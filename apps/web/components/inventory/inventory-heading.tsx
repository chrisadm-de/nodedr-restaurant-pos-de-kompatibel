"use client";

import { useI18n } from "@/lib/i18n/context";

/**
 * The page heading every inventory sub-page shares. They all sit under the
 * Inventory section, so the title and the one-line description are identical;
 * only Transfers and similar pages pass their own subtitle.
 */
export function InventoryHeading({ subtitleKey = "stock.subtitle" }: { subtitleKey?: string }) {
  const { t } = useI18n();
  return (
    <div>
      <h1 className="text-[32px] font-semibold tracking-tight text-foreground">{t("stock.title")}</h1>
      <p className="text-sm text-muted-foreground">{t(subtitleKey)}</p>
    </div>
  );
}
