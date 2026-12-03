import { z } from "zod";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");

export const expenseSchema = z.object({
  spentOn: isoDate,
  category: z.string().trim().min(1).max(60),
  amount: z.coerce.number().positive(),
  note: z.string().max(300).optional(),
  paidFromCash: z.boolean().default(false),
});
export type ExpenseDto = z.infer<typeof expenseSchema>;

export const cashClosingSchema = z.object({
  businessDate: isoDate,
  openingFloat: z.coerce.number().min(0).default(0),
  countedCash: z.coerce.number().min(0),
  note: z.string().max(300).optional(),
});
export type CashClosingDto = z.infer<typeof cashClosingSchema>;

/** Mid-day cash drawer movement: money put into or taken out of the till. */
export const cashMovementSchema = z.object({
  businessDate: isoDate,
  kind: z.enum(['PAY_IN', 'PAYOUT']),
  amount: z.coerce.number().positive(),
  reason: z.string().trim().min(1).max(60),
  note: z.string().max(300).optional(),
  /** Set when entered on a phone offline: re-sends never add it twice. */
  clientRequestId: z.string().min(8).max(64).optional(),
});
export type CashMovementDto = z.infer<typeof cashMovementSchema>;

/** Locks a calendar month/year per branch and snapshots its figures. */
export const periodClosingSchema = z.object({
  periodKind: z.enum(['MONTHLY', 'YEARLY']),
  /** First day of the period, YYYY-MM-DD. */
  periodStart: isoDate,
  note: z.string().max(300).optional(),
});
export type PeriodClosingDto = z.infer<typeof periodClosingSchema>;
