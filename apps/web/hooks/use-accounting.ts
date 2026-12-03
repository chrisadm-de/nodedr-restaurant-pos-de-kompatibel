"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

export interface ExpenseRow {
  id: string;
  spentOn: string;
  category: string;
  amount: string;
  note: string | null;
  paidFromCash: boolean;
}
export interface ClosingPreview {
  businessDate: string;
  openingFloat: number;
  cashSales: number;
  cashExpenses: number;
  payIns: number;
  payouts: number;
  expectedCash: number;
}
export interface ClosingRow {
  id: string;
  businessDate: string;
  expectedCash: string;
  countedCash: string;
  variance: string;
  note: string | null;
}
export interface CashMovementRow {
  id: string;
  businessDate: string;
  kind: string;
  amount: string;
  reason: string;
  note: string | null;
}
export interface PeriodClosingRow {
  id: string;
  periodKind: string;
  periodStart: string;
  periodEnd: string;
  lockedAt: string;
  netSales: string;
  taxCollected: string;
  refunds: string;
  totalExpenses: string;
  payrollCost: string;
  cashSales: string;
  cashExpenses: string;
  payIns: string;
  payouts: string;
  cashVariance: string;
  netProfit: string;
  note: string | null;
}
export interface ProfitLoss {
  orders: number;
  grossCollected: number;
  taxCollected: number;
  refunds: number;
  netSales: number;
  expenses: { category: string; amount: number }[];
  totalExpenses: number;
  payrollCost: number;
  netProfit: number;
}
export interface GstReport {
  orders: number;
  rows: { ratePercent: number; taxableValue: number; tax: number; total: number }[];
  totalTaxable: number;
  totalTax: number;
}
export interface BranchRow {
  branchId: string;
  name: string;
  orders: number;
  sales: number;
  openOrders: number;
  lowStockItems: number;
  inventoryValue: number;
}

const q = (b: string | null) => `branchId=${b}`;

export function useExpenses(branchId: string | null, from: string, to: string) {
  return useQuery({
    queryKey: ["acct", "expenses", branchId, from, to],
    queryFn: () => api.get<ExpenseRow[]>(`/accounting/expenses?${q(branchId)}&from=${from}&to=${to}`),
    enabled: !!branchId,
  });
}
export function useClosingPreview(branchId: string | null, date: string, openingFloat: number) {
  return useQuery({
    queryKey: ["acct", "preview", branchId, date, openingFloat],
    queryFn: () =>
      api.get<ClosingPreview>(`/accounting/closing/preview?${q(branchId)}&date=${date}&openingFloat=${openingFloat}`),
    enabled: !!branchId,
  });
}
export function useClosings(branchId: string | null) {
  return useQuery({
    queryKey: ["acct", "closings", branchId],
    queryFn: () => api.get<ClosingRow[]>(`/accounting/closing?${q(branchId)}`),
    enabled: !!branchId,
  });
}
export interface PhoneTillRow {
  id: string;
  deviceName: string;
  businessDate: string;
  expectedCash: number;
  countedCash: number;
  variance: number;
  netSales: number;
  closedByName: string | null;
  closedAt: string;
}
/** Each phone's own day-end cash count (phone app, standalone mode). */
export function usePhoneTills(branchId: string | null) {
  return useQuery({
    queryKey: ["acct", "phone-tills", branchId],
    queryFn: () => api.get<PhoneTillRow[]>(`/mobile/standalone/till-closings?${q(branchId)}`),
    enabled: !!branchId,
  });
}
export function usePeriodClosings(branchId: string | null) {
  return useQuery({
    queryKey: ["acct", "period-closings", branchId],
    queryFn: () => api.get<PeriodClosingRow[]>(`/accounting/period-closings?${q(branchId)}`),
    enabled: !!branchId,
  });
}
export function useCashMovements(branchId: string | null, from: string, to: string) {
  return useQuery({
    queryKey: ["acct", "movements", branchId, from, to],
    queryFn: () => api.get<CashMovementRow[]>(`/accounting/movements?${q(branchId)}&from=${from}&to=${to}`),
    enabled: !!branchId,
  });
}
export function useProfitLoss(branchId: string | null, from: string, to: string) {
  return useQuery({
    queryKey: ["acct", "pnl", branchId, from, to],
    queryFn: () => api.get<ProfitLoss>(`/accounting/profit-loss?${q(branchId)}&from=${from}&to=${to}`),
    enabled: !!branchId,
  });
}
export function useGst(branchId: string | null, from: string, to: string) {
  return useQuery({
    queryKey: ["acct", "gst", branchId, from, to],
    queryFn: () => api.get<GstReport>(`/accounting/gst?${q(branchId)}&from=${from}&to=${to}`),
    enabled: !!branchId,
  });
}
export function useBranchOverview(from: string, to: string) {
  return useQuery({
    queryKey: ["acct", "branches", from, to],
    queryFn: () => api.get<BranchRow[]>(`/accounting/branches?from=${from}&to=${to}`),
  });
}

export function useAccountingActions(branchId: string | null) {
  const qc = useQueryClient();
  const done = () => qc.invalidateQueries({ queryKey: ["acct"] });
  return {
    addExpense: useMutation({
      mutationFn: (dto: { spentOn: string; category: string; amount: number; note?: string; paidFromCash: boolean }) =>
        api.post(`/accounting/expenses?${q(branchId)}`, dto),
      onSuccess: done,
    }),
    deleteExpense: useMutation({
      mutationFn: (id: string) => api.delete(`/accounting/expenses/${id}?${q(branchId)}`),
      onSuccess: done,
    }),
    closeDay: useMutation({
      mutationFn: (dto: { businessDate: string; openingFloat: number; countedCash: number; note?: string }) =>
        api.post(`/accounting/closing?${q(branchId)}`, dto),
      onSuccess: done,
    }),
    addCashMovement: useMutation({
      mutationFn: (dto: { businessDate: string; kind: string; amount: number; reason: string; note?: string }) =>
        api.post(`/accounting/movements?${q(branchId)}`, dto),
      onSuccess: done,
    }),
    deleteCashMovement: useMutation({
      mutationFn: (id: string) => api.delete(`/accounting/movements/${id}?${q(branchId)}`),
      onSuccess: done,
    }),
    lockPeriod: useMutation({
      mutationFn: (dto: { periodKind: string; periodStart: string; note?: string }) =>
        api.post(`/accounting/period-closings?${q(branchId)}`, dto),
      onSuccess: done,
    }),
  };
}
