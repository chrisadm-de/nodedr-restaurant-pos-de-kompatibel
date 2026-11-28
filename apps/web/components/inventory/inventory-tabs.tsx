"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { hasPermission, useCurrentUser } from "@/hooks/use-auth";
import { useI18n } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";

const TABS = [
  { labelKey: "stock.tab.items", href: "/inventory" },
  { labelKey: "stock.tab.areas", href: "/inventory/areas" },
  { labelKey: "stock.tab.stockTake", href: "/inventory/stock-take" },
  { labelKey: "stock.tab.shoppingList", href: "/inventory/shopping-list" },
  { labelKey: "stock.tab.journal", href: "/inventory/journal" },
  { labelKey: "stock.tab.report", href: "/inventory/stock-report" },
  { labelKey: "stock.tab.recipes", href: "/inventory/recipes" },
  { labelKey: "stock.tab.yield", href: "/inventory/yield-analysis" },
  { labelKey: "stock.tab.suppliers", href: "/inventory/suppliers" },
  { labelKey: "stock.tab.purchaseOrders", href: "/inventory/purchase-orders" },
  { labelKey: "stock.tab.procurement", href: "/inventory/procurement" },
  { labelKey: "stock.tab.transfers", href: "/inventory/transfers" },
  { labelKey: "stock.tab.waste", href: "/inventory/waste" },
];

// Tabs a Stock Journal manager (no general inventory permission) can actually use; the rest would only show errors.
const JOURNAL_TABS = new Set(["/inventory/journal", "/inventory/waste"]);

export function InventoryTabs() {
  const { t } = useI18n();
  const pathname = usePathname();
  const { data: me } = useCurrentUser();
  const tabs = hasPermission(me?.user, "inventory.manage") ? TABS : TABS.filter((t) => JOURNAL_TABS.has(t.href));

  return (
    <nav aria-label={t("stock.tabsAria")} className="flex gap-1 overflow-x-auto border-b border-border">
      {tabs.map((tab) => {
        const isActive =
          tab.href === "/inventory" ? pathname === "/inventory" : pathname?.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              "whitespace-nowrap border-b-2 px-3 pb-3 text-sm font-medium transition-colors",
              isActive
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t(tab.labelKey)}
          </Link>
        );
      })}
    </nav>
  );
}
