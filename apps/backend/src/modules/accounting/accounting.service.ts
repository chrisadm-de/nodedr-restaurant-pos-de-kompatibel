import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import type {
  CashClosingDto,
  CashMovementDto,
  ExpenseDto,
  PeriodClosingDto,
} from '@nodedr-restaurant/types';
import { zonedRange } from '../../common/time';
import { BranchTimeService } from '../../common/services/branch-time.service';
import { PrismaService } from '../../prisma/prisma.service';
import { FiskaltrustDeService } from '../fiskaltrust-de/fiskaltrust-de.service';
import {
  expectedCash,
  gstSummary,
  netCashMovements,
  round2,
} from './accounting.calc';

const dayStart = (d: string) => new Date(`${d}T00:00:00.000Z`);
const dayAfter = (d: string) => new Date(dayStart(d).getTime() + 86_400_000);
const isoDateOf = (d: Date) => d.toISOString().slice(0, 10);

@Injectable()
export class AccountingService {
  private readonly logger = new Logger(AccountingService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly time: BranchTimeService,
    private readonly fiscal: FiskaltrustDeService,
  ) {}

  // --- Expenses ------------------------------------------------------------

  listExpenses(branchId: string, from: string, to: string) {
    return this.prisma.expense.findMany({
      where: { branchId, spentOn: { gte: dayStart(from), lte: dayStart(to) } },
      orderBy: [{ spentOn: 'desc' }, { createdAt: 'desc' }],
      take: 500,
    });
  }

  async createExpense(branchId: string, userId: string, dto: ExpenseDto) {
    if (dto.paidFromCash) {
      await this.assertDayOpen(branchId, dto.spentOn);
    }
    return this.prisma.expense.create({
      data: {
        branchId,
        createdById: userId,
        spentOn: dayStart(dto.spentOn),
        category: dto.category,
        amount: dto.amount,
        note: dto.note,
        paidFromCash: dto.paidFromCash,
      },
    });
  }

  async deleteExpense(branchId: string, id: string) {
    const expense = await this.prisma.expense.findFirst({
      where: { id, branchId },
    });
    if (!expense) throw new NotFoundException('Expense not found');
    if (expense.paidFromCash) {
      await this.assertDayOpen(
        branchId,
        expense.spentOn.toISOString().slice(0, 10),
      );
    }
    await this.prisma.expense.delete({ where: { id } });
    return { ok: true };
  }

  // --- Daily cash closing --------------------------------------------------

  /** What the till should hold for a day, before anyone counts it. */
  async closingPreview(branchId: string, date: string, openingFloat = 0) {
    const from = dayStart(date); // @db.Date column: a plain calendar date
    const range = zonedRange(date, date, await this.time.tzForBranch(branchId));
    const [sales, refunds, expenses, movements] = await Promise.all([
      this.prisma.payment.aggregate({
        where: {
          method: 'CASH',
          createdAt: range,
          order: { branchId },
        },
        _sum: { amount: true },
      }),
      this.prisma.refund.aggregate({
        where: {
          method: 'CASH',
          createdAt: range,
          order: { branchId },
        },
        _sum: { amount: true },
      }),
      this.prisma.expense.aggregate({
        where: { branchId, spentOn: from, paidFromCash: true },
        _sum: { amount: true },
      }),
      this.prisma.cashMovement.findMany({
        where: { branchId, businessDate: from },
        select: { kind: true, amount: true },
      }),
    ]);
    const cashSales = Number(sales._sum.amount ?? 0);
    const cashRefunds = Number(refunds._sum.amount ?? 0);
    const cashExpenses = Number(expenses._sum.amount ?? 0);
    const netMovements = netCashMovements(
      movements.map((m) => ({ kind: m.kind, amount: Number(m.amount) })),
    );
    return {
      businessDate: date,
      openingFloat,
      cashSales: round2(cashSales - cashRefunds),
      cashExpenses: round2(cashExpenses),
      payIns: round2(
        movements
          .filter((m) => m.kind === 'PAY_IN')
          .reduce((s, m) => s + Number(m.amount), 0),
      ),
      payouts: round2(
        movements
          .filter((m) => m.kind === 'PAYOUT')
          .reduce((s, m) => s + Number(m.amount), 0),
      ),
      expectedCash: expectedCash(
        openingFloat,
        cashSales,
        cashRefunds,
        cashExpenses,
        netMovements,
      ),
    };
  }

  async closeDay(branchId: string, userId: string, dto: CashClosingDto) {
    await this.assertDayOpen(branchId, dto.businessDate);
    const existing = await this.prisma.cashClosing.findUnique({
      where: {
        branchId_businessDate: {
          branchId,
          businessDate: dayStart(dto.businessDate),
        },
      },
    });
    if (existing) throw new BadRequestException('This day is already closed');
    const p = await this.closingPreview(
      branchId,
      dto.businessDate,
      dto.openingFloat,
    );
    // KassenSichV: closing the till creates a daily-closing receipt
    // (0x4445…0007) in the fiskaltrust queue. Best-effort: the cash closing
    // must succeed even when the fiscal module is off or the middleware is
    // down — the pending row is retried by the 5-minute worker.
    const closing = await this.prisma.cashClosing.create({
      data: {
        branchId,
        businessDate: dayStart(dto.businessDate),
        openingFloat: dto.openingFloat,
        cashSales: p.cashSales,
        cashExpenses: p.cashExpenses,
        expectedCash: p.expectedCash,
        countedCash: dto.countedCash,
        variance: round2(dto.countedCash - p.expectedCash),
        note: dto.note,
        closedById: userId,
      },
    });
    try {
      await this.fiscal.recordDailyClosing({
        branchId,
        businessDate: dto.businessDate,
        cashSales: p.cashSales,
        cashExpenses: p.cashExpenses,
        payIns: p.payIns,
        payouts: p.payouts,
      });
    } catch (err) {
      // Never block the cash closing on the fiscal queue; the pending row
      // either exists already (idempotent) or the error is transient.
      this.logger.warn(
        `Daily-closing receipt for ${dto.businessDate} not queued: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
    return closing;
  }

  listClosings(branchId: string) {
    return this.prisma.cashClosing.findMany({
      where: { branchId },
      orderBy: { businessDate: 'desc' },
      take: 60,
    });
  }

  // --- Cash movements (pay-in / payout) -------------------------------------

  /** A movement on a closed day would change the day's expected cash after
   * the count was signed — block it like a post-close cash expense. Also
   * blocks days inside a locked month/year period. */
  private async assertDayOpen(branchId: string, businessDate: string) {
    const date = dayStart(businessDate);
    const closed = await this.prisma.cashClosing.findUnique({
      where: {
        branchId_businessDate: {
          branchId,
          businessDate: date,
        },
      },
    });
    if (closed) throw new BadRequestException('That day is already closed');
    const locked = await this.prisma.periodClosing.findFirst({
      where: {
        branchId,
        periodStart: { lte: date },
        periodEnd: { gte: date },
      },
      select: { id: true, periodKind: true },
    });
    if (locked)
      throw new BadRequestException(
        `That day is inside a locked ${locked.periodKind.toLowerCase()} closing`,
      );
  }

  async listMovements(branchId: string, from: string, to: string) {
    return this.prisma.cashMovement.findMany({
      where: {
        branchId,
        businessDate: { gte: dayStart(from), lte: dayStart(to) },
      },
      orderBy: [{ businessDate: 'desc' }, { createdAt: 'desc' }],
      take: 500,
    });
  }

  async createMovement(branchId: string, userId: string, dto: CashMovementDto) {
    await this.assertDayOpen(branchId, dto.businessDate);
    return this.prisma.cashMovement.create({
      data: {
        branchId,
        businessDate: dayStart(dto.businessDate),
        kind: dto.kind,
        amount: dto.amount,
        reason: dto.reason,
        note: dto.note,
        recordedById: userId,
        clientRequestId: dto.clientRequestId,
      },
    });
  }

  async deleteMovement(branchId: string, id: string) {
    const movement = await this.prisma.cashMovement.findFirst({
      where: { id, branchId },
    });
    if (!movement) throw new NotFoundException('Cash movement not found');
    await this.assertDayOpen(
      branchId,
      movement.businessDate.toISOString().slice(0, 10),
    );
    await this.prisma.cashMovement.delete({ where: { id } });
    return { ok: true };
  }

  // --- Monthly / yearly period closings -------------------------------------

  /** A month or year span, validated against the chosen period kind. */
  private static periodSpan(
    periodKind: 'MONTHLY' | 'YEARLY',
    periodStart: string,
  ): { from: string; to: string } {
    const [y, m] = periodStart.split('-').map(Number);
    if (periodKind === 'MONTHLY') {
      if (Number(periodStart.slice(8, 10)) !== 1)
        throw new BadRequestException(
          'periodStart must be the first day of the month',
        );
      const last = new Date(Date.UTC(y, m, 0));
      return { from: periodStart, to: isoDateOf(last) };
    }
    if (m !== 1 || Number(periodStart.slice(8, 10)) !== 1)
      throw new BadRequestException(
        'periodStart must be January 1st for a yearly closing',
      );
    return { from: periodStart, to: `${y}-12-31` };
  }

  listPeriodClosings(branchId: string) {
    return this.prisma.periodClosing.findMany({
      where: { branchId },
      orderBy: { periodStart: 'desc' },
      take: 60,
    });
  }

  async lockPeriod(branchId: string, userId: string, dto: PeriodClosingDto) {
    const { from, to } = AccountingService.periodSpan(
      dto.periodKind,
      dto.periodStart,
    );
    const existing = await this.prisma.periodClosing.findUnique({
      where: {
        branchId_periodKind_periodStart: {
          branchId,
          periodKind: dto.periodKind,
          periodStart: dayStart(dto.periodStart),
        },
      },
    });
    if (existing)
      throw new BadRequestException('This period is already locked');

    // Snapshot the P&L figures via the existing report maths, over the whole
    // period, in the branch's own calendar.
    const tz = await this.time.tzForBranch(branchId);
    const range = zonedRange(from, to, tz);
    const [orders, refunds, expenses, runs, payInsAgg, payoutAgg, closings] =
      await Promise.all([
        this.prisma.order.aggregate({
          where: { branchId, status: 'PAID', billedAt: range },
          _sum: { totalAmount: true, tipAmount: true, taxAmount: true },
          _count: { _all: true },
        }),
        this.prisma.refund.aggregate({
          where: { createdAt: range, order: { branchId } },
          _sum: { amount: true },
        }),
        this.prisma.expense.groupBy({
          by: ['category'],
          where: {
            branchId,
            spentOn: { gte: dayStart(from), lt: dayAfter(to) },
          },
          _sum: { amount: true },
        }),
        this.prisma.payrollRun.findMany({
          where: {
            branchId,
            status: { in: ['FINALIZED', 'PAID'] },
            periodEnd: { gte: dayStart(from), lt: dayAfter(to) },
          },
          include: { lines: true },
        }),
        this.prisma.cashMovement.aggregate({
          where: {
            branchId,
            businessDate: { gte: dayStart(from), lte: dayStart(to) },
            kind: 'PAY_IN',
          },
          _sum: { amount: true },
        }),
        this.prisma.cashMovement.aggregate({
          where: {
            branchId,
            businessDate: { gte: dayStart(from), lte: dayStart(to) },
            kind: 'PAYOUT',
          },
          _sum: { amount: true },
        }),
        this.prisma.cashClosing.findMany({
          where: {
            branchId,
            businessDate: { gte: dayStart(from), lte: dayStart(to) },
          },
          select: { variance: true, cashSales: true, cashExpenses: true },
        }),
      ]);
    const collected =
      Number(orders._sum.totalAmount ?? 0) - Number(orders._sum.tipAmount ?? 0);
    const tax = Number(orders._sum.taxAmount ?? 0);
    const refunded = Number(refunds._sum.amount ?? 0);
    const netSales = round2(collected - tax - refunded);
    const totalExpenses = round2(
      expenses.reduce((s, e) => s + Number(e._sum.amount ?? 0), 0),
    );
    const payrollCost = round2(
      runs
        .flatMap((r) => r.lines)
        .reduce((s, l) => s + Number(l.netPay) - Number(l.tipShare), 0),
    );
    const netProfit = round2(netSales - totalExpenses - payrollCost);

    return this.prisma.periodClosing.create({
      data: {
        branchId,
        periodKind: dto.periodKind,
        periodStart: dayStart(dto.periodStart),
        periodEnd: dayStart(to),
        netSales,
        taxCollected: round2(tax),
        refunds: round2(refunded),
        totalExpenses,
        payrollCost,
        cashSales: round2(
          closings.reduce((s, c) => s + Number(c.cashSales ?? 0), 0),
        ),
        cashExpenses: round2(
          closings.reduce((s, c) => s + Number(c.cashExpenses ?? 0), 0),
        ),
        payIns: round2(Number(payInsAgg._sum.amount ?? 0)),
        payouts: round2(Number(payoutAgg._sum.amount ?? 0)),
        cashVariance: round2(
          closings.reduce((s, c) => s + Number(c.variance ?? 0), 0),
        ),
        netProfit,
        note: dto.note,
        lockedById: userId,
      },
    });
  }

  // --- Reports -------------------------------------------------------------

  /** Profit & loss for a period (cash-basis on bills paid in the period). */
  async profitAndLoss(branchId: string, from: string, to: string) {
    const f = dayStart(from); // date columns (expenses, payroll periods)
    const t = dayAfter(to);
    const range = zonedRange(from, to, await this.time.tzForBranch(branchId));
    const [orders, refunds, expenses, runs] = await Promise.all([
      this.prisma.order.aggregate({
        where: { branchId, status: 'PAID', billedAt: range },
        _sum: { totalAmount: true, tipAmount: true, taxAmount: true },
        _count: { _all: true },
      }),
      this.prisma.refund.aggregate({
        where: { createdAt: range, order: { branchId } },
        _sum: { amount: true },
      }),
      this.prisma.expense.groupBy({
        by: ['category'],
        where: { branchId, spentOn: { gte: f, lt: t } },
        _sum: { amount: true },
        orderBy: { category: 'asc' },
      }),
      this.prisma.payrollRun.findMany({
        where: {
          branchId,
          // A run disappears from the P&L the moment it is paid if only
          // FINALIZED is selected. Approved runs stay a cost after payment.
          status: { in: ['FINALIZED', 'PAID'] },
          periodEnd: { gte: f, lt: t },
        },
        include: { lines: true },
      }),
    ]);

    // Tips belong to staff, not the restaurant, so they are excluded from
    // revenue (and from payroll cost below).
    const collected =
      Number(orders._sum.totalAmount ?? 0) - Number(orders._sum.tipAmount ?? 0);
    const tax = Number(orders._sum.taxAmount ?? 0);
    const refunded = Number(refunds._sum.amount ?? 0);
    const netSales = round2(collected - tax - refunded);
    const expenseRows = expenses.map((e) => ({
      category: e.category,
      amount: round2(Number(e._sum.amount ?? 0)),
    }));
    const totalExpenses = round2(expenseRows.reduce((s, e) => s + e.amount, 0));
    const payrollCost = round2(
      runs
        .flatMap((r) => r.lines)
        .reduce(
          // netPay is the authoritative figure after approved allowances,
          // bonus, late/absence and other deductions. Tips are staff money,
          // already excluded from revenue above, so exclude them here too.
          (s, l) => s + Number(l.netPay) - Number(l.tipShare),
          0,
        ),
    );
    return {
      from,
      to,
      orders: orders._count._all,
      grossCollected: round2(collected),
      taxCollected: round2(tax),
      refunds: round2(refunded),
      netSales,
      expenses: expenseRows,
      totalExpenses,
      payrollCost,
      netProfit: round2(netSales - totalExpenses - payrollCost),
    };
  }

  async gstReport(branchId: string, from: string, to: string) {
    const range = zonedRange(from, to, await this.time.tzForBranch(branchId));
    const [orders, refunds] = await Promise.all([
      this.prisma.order.findMany({
        where: { branchId, status: 'PAID', billedAt: range },
        select: {
          id: true,
          totalAmount: true,
          subtotal: true,
          discountAmount: true,
          loyaltyDiscountAmount: true,
          items: { select: { lineTotal: true, taxRateSnapshot: true } },
        },
      }),
      this.prisma.refund.groupBy({
        by: ['orderId'],
        where: { createdAt: range, order: { branchId } },
        _sum: { amount: true },
      }),
    ]);
    const refunded = new Map(
      refunds.map((r) => [r.orderId, Number(r._sum.amount ?? 0)]),
    );
    const lines = orders.flatMap((o) => {
      const subtotal = Number(o.subtotal);
      const charged =
        subtotal - Number(o.discountAmount) - Number(o.loyaltyDiscountAmount);
      // A refund reverses the taxable sale for GST purposes just as it does
      // for P&L. Prorate every line by how much of this bill was refunded.
      const refundRatio = Math.min(
        1,
        (refunded.get(o.id) ?? 0) / Math.max(Number(o.totalAmount), 0.01),
      );
      const factor =
        (subtotal > 0 ? Math.max(0, charged) / subtotal : 1) *
        (1 - refundRatio);
      return o.items.map((i) => ({
        lineTotal: Number(i.lineTotal),
        taxRatePercent: Number(i.taxRateSnapshot),
        factor,
      }));
    });
    return { from, to, orders: orders.length, ...gstSummary(lines) };
  }

  /** Cross-branch snapshot for the whole restaurant. */
  async branchOverview(restaurantId: string, from: string, to: string) {
    const range = zonedRange(
      from,
      to,
      await this.time.tzForRestaurant(restaurantId),
    );
    const branches = await this.prisma.branch.findMany({
      where: { restaurantId, isActive: true },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
    return Promise.all(
      branches.map(async (b) => {
        const [sales, open, ingredients] = await Promise.all([
          this.prisma.order.aggregate({
            where: {
              branchId: b.id,
              status: 'PAID',
              billedAt: range,
            },
            _sum: { totalAmount: true },
            _count: { _all: true },
          }),
          this.prisma.order.count({
            where: { branchId: b.id, status: 'OPEN' },
          }),
          this.prisma.ingredient.findMany({
            where: { branchId: b.id },
            select: {
              currentStock: true,
              reorderLevel: true,
              costPerUnit: true,
            },
          }),
        ]);
        return {
          branchId: b.id,
          name: b.name,
          orders: sales._count._all,
          sales: round2(Number(sales._sum.totalAmount ?? 0)),
          openOrders: open,
          lowStockItems: ingredients.filter(
            (i) =>
              Number(i.reorderLevel) > 0 &&
              Number(i.currentStock) <= Number(i.reorderLevel),
          ).length,
          inventoryValue: round2(
            ingredients.reduce(
              (s, i) => s + Number(i.currentStock) * Number(i.costPerUnit),
              0,
            ),
          ),
        };
      }),
    );
  }
}
