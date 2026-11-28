"use client";

import type { IngredientUnit, WasteReason } from "@nodedr-restaurant/types";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { selectClass } from "@/components/inventory/production-entry-dialog";
import { useCreateWaste, useProductionEntries, useStockItems } from "@/hooks/use-stock-journal";
import { api, ApiError } from "@/lib/api";
import { toast } from "@/lib/toast";
import { useI18n } from "@/lib/i18n/context";

// The stored value is the enum the API expects; labelKey is what the UI prints.
export const WASTE_REASONS: { value: WasteReason; labelKey: string }[] = [
  { value: "SPOILED", labelKey: "stock.wasteReason.spoiled" },
  { value: "EXPIRED", labelKey: "stock.wasteReason.expired" },
  { value: "OVER_PRODUCTION", labelKey: "stock.wasteReason.overProduction" },
  { value: "DAMAGED", labelKey: "stock.wasteReason.damaged" },
  { value: "RETURNED_PLATE", labelKey: "stock.wasteReason.returnedPlate" },
  { value: "PREP_TRIM", labelKey: "stock.wasteReason.prepTrim" },
  { value: "STORAGE_TEMPERATURE", labelKey: "stock.wasteReason.storageTemperature" },
  { value: "PREP_ERROR", labelKey: "stock.wasteReason.prepError" },
  { value: "OTHER", labelKey: "stock.wasteReason.other" },
];

const SHIFTS: { value: string; labelKey: string }[] = [
  { value: "Morning", labelKey: "stock.shift.morning" },
  { value: "Afternoon", labelKey: "stock.shift.afternoon" },
  { value: "Evening", labelKey: "stock.shift.evening" },
  { value: "Night", labelKey: "stock.shift.night" },
];

type TranslateFn = (key: string, vars?: Record<string, string | number>) => string;

/** Localised label for a stored waste reason; falls back to the raw value. */
export function wasteReasonLabel(value: string, t: TranslateFn): string {
  const row = WASTE_REASONS.find((r) => r.value === value);
  return row ? t(row.labelKey) : value;
}

// Built for service time: item, quantity, reason, one tap. The only extra choice is whether the loss is
// already inside a production entry, so the same food is never taken off stock twice.
export function LogWasteDialog({ branchId }: { branchId: string | null }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [item, setItem] = useState("");
  const [qty, setQty] = useState("");
  const [unit, setUnit] = useState("");
  const [reason, setReason] = useState<WasteReason>("SPOILED");
  const [shift, setShift] = useState("");
  const [note, setNote] = useState("");
  const [inProd, setInProd] = useState(false);
  const [prodId, setProdId] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const { data: items } = useStockItems(branchId);
  const { data: entries } = useProductionEntries(branchId, { status: "POSTED" });
  const create = useCreateWaste(branchId);
  const chosen = items?.find((i) => i.id === item);
  const candidates = (entries ?? []).filter((e) => e.lines.some((l) => l.ingredientId === item));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    // The photo is optional: if it cannot be uploaded the waste is still recorded, without it.
    let photoUrl: string | undefined;
    if (photo) {
      setUploading(true);
      try {
        photoUrl = (await api.upload<{ url: string }>(`/inventory/waste/photo?branchId=${branchId}`, photo)).url;
      } catch {
        toast.error(t("stock.logWaste.photoFailed"));
      }
      setUploading(false);
    }
    create.mutate(
      {
        ingredientId: item, quantity: qty, unit: (unit || chosen?.unit) as IngredientUnit, reason,
        shift: shift || undefined, note: note || undefined, photoUrl,
        includedInProduction: inProd, productionEntryId: inProd ? prodId : undefined,
        idempotencyKey: `web-${crypto.randomUUID()}`,
      },
      {
        onSuccess: (r) => {
          toast.success(
            r.status === "PENDING_APPROVAL" ? t("stock.logWaste.recordedPending") : t("stock.logWaste.recorded"),
          );
          setOpen(false); setPhoto(null); setItem(""); setQty(""); setNote(""); setInProd(false); setProdId("");
        },
        onError: (er) => setErr(er instanceof ApiError ? er.message : t("stock.logWaste.couldNotRecord")),
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button>{t("stock.logWaste.button")}</Button>} />
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-md">
        <form onSubmit={submit} className="flex flex-col gap-3">
          <DialogHeader><DialogTitle>{t("stock.logWaste.title")}</DialogTitle></DialogHeader>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="w-item">{t("stock.item")}</Label>
            <select id="w-item" className={selectClass} value={item} onChange={(e) => { setItem(e.target.value); setUnit(""); setProdId(""); }} required>
              <option value="">{t("stock.logWaste.choose")}</option>
              <optgroup label={t("stock.logWaste.groupFinished")}>{(items ?? []).filter((i) => i.kind === "PREPARED").map((i) => (<option key={i.id} value={i.id}>{i.name}</option>))}</optgroup>
              <optgroup label={t("stock.logWaste.groupIngredients")}>{(items ?? []).filter((i) => i.kind === "PURCHASED").map((i) => (<option key={i.id} value={i.id}>{i.name}</option>))}</optgroup>
            </select>
          </div>
          <div className="grid grid-cols-[1fr_6rem] gap-2">
            <div className="flex flex-col gap-1.5"><Label htmlFor="w-qty">{t("stock.colQuantity")}</Label><Input id="w-qty" inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} required /></div>
            <div className="flex flex-col gap-1.5"><Label htmlFor="w-unit">{t("stock.colUnit")}</Label>
              <select id="w-unit" className={selectClass} value={unit || chosen?.unit || ""} onChange={(e) => setUnit(e.target.value)}>{(chosen?.units ?? []).map((u) => (<option key={u}>{u}</option>))}</select></div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col gap-1.5"><Label htmlFor="w-reason">{t("stock.reason")}</Label>
              <select id="w-reason" className={selectClass} value={reason} onChange={(e) => setReason(e.target.value as WasteReason)}>{WASTE_REASONS.map((r) => (<option key={r.value} value={r.value}>{t(r.labelKey)}</option>))}</select></div>
            <div className="flex flex-col gap-1.5"><Label htmlFor="w-shift">{t("stock.shift")}</Label>
              <select id="w-shift" className={selectClass} value={shift} onChange={(e) => setShift(e.target.value)}><option value="">{t("stock.logWaste.noShift")}</option>{SHIFTS.map((sh) => (<option key={sh.value} value={sh.value}>{t(sh.labelKey)}</option>))}</select></div>
          </div>
          <Input aria-label={t("stock.logWaste.notePlaceholder")} placeholder={reason === "OTHER" ? t("stock.logWaste.noteRequired") : t("stock.logWaste.notePlaceholder")} value={note} onChange={(e) => setNote(e.target.value)} />
          <label className="flex flex-col gap-1.5 text-sm">{t("stock.logWaste.photo")}<input type="file" accept="image/*" capture="environment" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} /></label>
          <fieldset className="flex flex-col gap-2 rounded-lg border border-border p-3">
            <legend className="px-1 text-xs font-medium text-muted-foreground">{t("stock.logWaste.inProductionQ")}</legend>
            <label className="flex items-center gap-2 text-sm"><input type="radio" checked={!inProd} onChange={() => setInProd(false)} /> {t("stock.logWaste.noNotYet")}</label>
            <label className="flex items-center gap-2 text-sm"><input type="radio" checked={inProd} onChange={() => setInProd(true)} /> {t("stock.logWaste.yesLessMade")}</label>
            {inProd && (
              <select aria-label={t("stock.logWaste.productionEntry")} className={selectClass} value={prodId} onChange={(e) => setProdId(e.target.value)} required>
                <option value="">{t("stock.logWaste.chooseProduction")}</option>
                {candidates.map((c) => (<option key={c.id} value={c.id}>{c.entryNo} · {new Date(c.producedAt).toLocaleDateString()}</option>))}
              </select>
            )}
          </fieldset>
          {err && <p role="alert" className="text-sm text-destructive">{err}</p>}
          <DialogFooter><Button type="submit" disabled={create.isPending || uploading || !item}>{create.isPending || uploading ? t("stock.saving") : t("stock.logWaste.button")}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
