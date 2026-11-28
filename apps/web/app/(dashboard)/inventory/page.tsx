"use client";

import { AlertTriangle } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ImportCsvDialog } from "@/components/imports/import-csv-dialog";
import { AddIngredientDialog } from "@/components/inventory/add-ingredient-dialog";
import { AdjustStockDialog } from "@/components/inventory/adjust-stock-dialog";
import { InventoryTabs } from "@/components/inventory/inventory-tabs";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { hasPermission, useCurrentUser } from "@/hooks/use-auth";
import { useBranch } from "@/hooks/use-branch";
import { useIngredients, useTrackingStatus } from "@/hooks/use-inventory";
import { useExpiring } from "@/hooks/use-stock-journal";
import { rank, STOCK_CATEGORIES, STOCK_CATEGORY_KEYS, STORAGE_AREAS, STORAGE_AREA_KEYS } from "@/lib/restaurant-stock";
import { useI18n } from "@/lib/i18n/context";
import { formatCurrency } from "@/lib/format";

function InventoryView() {
  const { t } = useI18n();
  const { branchId } = useBranch();
  const { data: me } = useCurrentUser();
  const canImport = hasPermission(me?.user, "inventory.manage");
  // A Stock Journal manager has no general inventory permission: this stock list would only show an error, so go to the journal.
  const router0 = useRouter();
  useEffect(() => {
    if (me?.user && !hasPermission(me.user, "inventory.manage") && hasPermission(me.user, "journal.manage")) router0.replace("/inventory/journal");
  }, [me, router0]);
  const [search, setSearch] = useState("");
  // Dashboard deep link: /inventory?filter=low starts on the low-stock view.
  const params = useSearchParams();
  const router = useRouter();
  const [view, setView] = useState<"all" | "raw" | "made" | "low" | "out">(() => (params.get("filter") === "low" ? "low" : "all"));
  const [area, setArea] = useState("");
  const [showValue, setShowValue] = useState(false);
  const { data: ingredients, isLoading } = useIngredients(branchId);
  const { data: trackingStatus } = useTrackingStatus(branchId);
  const { data: expiring } = useExpiring(branchId, 3);

  const isOut = (i: { currentStock: string }) => Number(i.currentStock) <= 0;
  const isLowish = (i: { currentStock: string; reorderLevel: string }) => !isOut(i) && Number(i.reorderLevel) > 0 && Number(i.currentStock) <= Number(i.reorderLevel);
  const active = (ingredients ?? []).filter((i) => i.isActive !== false);
  const lowCount = active.filter(isLowish).length;
  const outCount = active.filter((i) => isOut(i) && i.kind !== "PREPARED").length;
  const areas = [...new Set(active.map((i) => i.storageLocation).filter((x): x is string => !!x))].sort((a, b) => rank(STORAGE_AREAS, a) - rank(STORAGE_AREAS, b) || a.localeCompare(b));
  const filtered = active.filter(
    (i) =>
      i.name.toLowerCase().includes(search.toLowerCase()) &&
      (!area || i.storageLocation === area) &&
      (view === "all" ||
        (view === "raw" && i.kind !== "PREPARED") ||
        (view === "made" && i.kind === "PREPARED") ||
        (view === "low" && (isLowish(i) || (isOut(i) && Number(i.reorderLevel) > 0))) ||
        (view === "out" && isOut(i) && i.kind !== "PREPARED")),
  );
  const byCat = new Map<string, typeof filtered>();
  for (const i of filtered) {
    const c = i.kind === "PREPARED" ? "Made in the kitchen" : i.category || "Other";
    byCat.set(c, [...(byCat.get(c) ?? []), i]);
  }
  const groups = [...byCat.entries()].sort(([a], [b]) => (a === "Made in the kitchen" ? 1 : b === "Made in the kitchen" ? -1 : rank(STOCK_CATEGORIES, a) - rank(STOCK_CATEGORIES, b) || a.localeCompare(b)));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[32px] font-semibold tracking-tight text-foreground">{t("stock.title")}</h1>
          <p className="text-sm text-muted-foreground">
            {t("stock.subtitle")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canImport && <ImportCsvDialog kind="ingredients" branchId={branchId} />}
          <AddIngredientDialog branchId={branchId} />
        </div>
      </div>

      <InventoryTabs />

      {trackingStatus && trackingStatus.problems.length > 0 && (
        <div role="alert" className="flex gap-3 rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
          <div className="flex flex-col gap-1">
            <p className="font-medium text-foreground">
              {trackingStatus.problems.length === 1
                ? t("stock.problemsOne", { count: trackingStatus.problems.length })
                : t("stock.problemsMany", { count: trackingStatus.problems.length })}
            </p>
            <p className="text-muted-foreground">
              {t("stock.problemsHint")}{" "}
              {trackingStatus.problems.map((p) => p.name).join(", ")}
            </p>
          </div>
        </div>
      )}

      <section aria-label={t("stock.today")} className="grid grid-cols-3 gap-3">
        {[
          { label: t("stock.runningLow"), n: lowCount, on: view === "low", set: "low" as const, tone: "text-warning" },
          { label: t("stock.outOfStock"), n: outCount, on: view === "out", set: "out" as const, tone: "text-destructive" },
          { label: t("stock.expiringIn3"), n: expiring?.length ?? 0, on: false, set: null, tone: "text-destructive", href: "/inventory/shopping-list#expiring" },
        ].map((tile) => (
          <button key={tile.label} type="button" aria-pressed={tile.on}
            onClick={() => (tile.href ? router.push(tile.href) : setView(view === tile.set ? "all" : tile.set!))}
            className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left sm:p-4 ${tile.on ? "border-primary bg-primary/5" : "border-border hover:bg-secondary"}`}>
            <span className={`text-2xl font-semibold tabular-nums ${tile.n ? tile.tone : "text-foreground"}`}>{tile.n}</span>
            <span className="text-xs text-muted-foreground sm:text-sm">{tile.label}</span>
          </button>
        ))}
      </section>

      <div className="flex flex-wrap items-center gap-2">
        <Input placeholder={t("stock.searchItems")} aria-label={t("stock.searchItems")} value={search} onChange={(e) => setSearch(e.target.value)} className="max-w-xs" />
        {([["all", t("stock.view.all")], ["raw", t("stock.view.raw")], ["made", t("stock.view.made")]] as const).map(([k, label]) => (
          <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)}
            className={"rounded-full border px-3.5 py-1.5 text-sm " + (view === k ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:bg-secondary")}>{label}</button>
        ))}
        <label className="ml-auto flex items-center gap-2 text-sm text-muted-foreground"><input type="checkbox" checked={showValue} onChange={(e) => setShowValue(e.target.checked)} /> {t("stock.showPurchaseValues")}</label>
      </div>
      {areas.length > 1 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label={t("stock.storageArea")}>
          <button type="button" aria-pressed={!area} onClick={() => setArea("")} className={"rounded-full border px-3 py-1 text-xs " + (!area ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground")}>{t("stock.everywhere")}</button>
          {areas.map((a) => (
            <button key={a} type="button" aria-pressed={area === a} onClick={() => setArea(area === a ? "" : a)} className={"rounded-full border px-3 py-1 text-xs " + (area === a ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground")}>{STORAGE_AREA_KEYS[a] ? t(STORAGE_AREA_KEYS[a]) : a}</button>
          ))}
        </div>
      )}

      {isLoading ? (
        <div className="flex flex-col gap-2">{Array.from({ length: 5 }).map((_, i) => (<Skeleton key={i} className="h-12 rounded-lg" />))}</div>
      ) : groups.length > 0 ? (
        groups.map(([cat, rows]) => (
          <section key={cat} aria-label={STOCK_CATEGORY_KEYS[cat] ? t(STOCK_CATEGORY_KEYS[cat]) : cat} className="flex flex-col gap-2">
            <h2 className="text-sm font-semibold text-foreground">
              {STOCK_CATEGORY_KEYS[cat] ? t(STOCK_CATEGORY_KEYS[cat]) : cat}{" "}
              <span className="font-normal text-muted-foreground">({rows.length})</span>
            </h2>
            <Card className="overflow-x-auto p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("stock.colItem")}</TableHead>
                    <TableHead className="text-right">{t("stock.colInStock")}</TableHead>
                    <TableHead className="text-right">{t("stock.colMinimum")}</TableHead>
                    {showValue && <TableHead className="text-right">{t("stock.colAvgCost")}</TableHead>}
                    {showValue && <TableHead className="text-right">{t("stock.colStockValue")}</TableHead>}
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((i) => {
                    const out = Number(i.currentStock) <= 0;
                    const low = !out && Number(i.reorderLevel) > 0 && Number(i.currentStock) <= Number(i.reorderLevel);
                    return (
                      <TableRow key={i.id}>
                        <TableCell className="font-medium text-foreground">
                          <div className="flex flex-wrap items-center gap-2">
                            {i.name}
                            {i.kind === "PREPARED" && <Badge variant="outline">{t("stock.madeHere")}</Badge>}
                            {out && <Badge variant="destructive" className="gap-1"><AlertTriangle className="h-3 w-3" />{t("stock.out")}</Badge>}
                            {low && <Badge variant="outline" className="gap-1 border-warning text-warning"><AlertTriangle className="h-3 w-3" />{t("stock.low")}</Badge>}
                          </div>
                          {i.storageLocation && (
                            <span className="text-xs font-normal text-muted-foreground">
                              {STORAGE_AREA_KEYS[i.storageLocation] ? t(STORAGE_AREA_KEYS[i.storageLocation]) : i.storageLocation}
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{i.currentStock} <span className="text-muted-foreground">{i.unit}</span></TableCell>
                        <TableCell className="text-right tabular-nums text-muted-foreground">{i.reorderLevel}</TableCell>
                        {showValue && <TableCell className="text-right tabular-nums">{formatCurrency(i.costPerUnit)}</TableCell>}
                        {showValue && <TableCell className="text-right tabular-nums">{formatCurrency(Number(i.currentStock) * Number(i.costPerUnit))}</TableCell>}
                        <TableCell><AdjustStockDialog branchId={branchId} ingredient={i} /></TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </Card>
          </section>
        ))
      ) : (
        <Card className="flex flex-col items-center gap-2 py-16 text-center">
          <p className="text-sm font-medium text-foreground">
            {ingredients && ingredients.length ? t("stock.emptyMatches") : t("stock.emptyNoItems")}
          </p>
          <p className="text-sm text-muted-foreground">
            {ingredients && ingredients.length ? t("stock.emptyMatchesHint") : t("stock.emptyNoItemsHint")}
          </p>
        </Card>
      )}
    </div>
  );
}

export default function InventoryPage() {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
      <InventoryView />
    </Suspense>
  );
}
