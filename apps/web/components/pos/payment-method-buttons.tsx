"use client";

import {
  Banknote,
  Building2,
  CreditCard,
  Gift,
  QrCode,
  Undo2,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";

// UPI is a brand name and stays as-is in every language.
const META: Record<string, { labelKey: string | null; fallback: string; Icon: LucideIcon }> = {
  CASH: { labelKey: "pos.pay.cash", fallback: "Cash", Icon: Banknote },
  CARD: { labelKey: "pos.pay.card", fallback: "Card", Icon: CreditCard },
  UPI: { labelKey: null, fallback: "UPI", Icon: QrCode },
  WALLET: { labelKey: "pos.pay.wallet", fallback: "Wallet", Icon: Wallet },
  BANK_TRANSFER: { labelKey: "pos.pay.bank", fallback: "Bank", Icon: Building2 },
  GIFT_CARD: { labelKey: "pos.pay.giftCard", fallback: "Gift card", Icon: Gift },
  STORE_CREDIT: { labelKey: "pos.pay.storeCredit", fallback: "Store credit", Icon: Undo2 },
  OTHER: { labelKey: "pos.pay.other", fallback: "Other", Icon: Wallet },
};

// One-tap payment method picker (replaces the dropdowns): big icon buttons
// that are quick to hit on a touch screen and show every choice at once.
export function PaymentMethodButtons<T extends string>({
  methods,
  value,
  onChange,
  label,
}: {
  methods: readonly T[];
  value: T;
  onChange: (m: T) => void;
  label?: string;
}) {
  const { t } = useI18n();
  return (
    <div
      className={cn("grid gap-2", methods.length > 4 ? "grid-cols-3" : "grid-cols-4")}
      role="radiogroup"
      aria-label={label ?? t("pos.paymentMethod")}
    >
      {methods.map((m) => {
        const meta = META[m];
        const text = meta?.labelKey ? t(meta.labelKey) : (meta?.fallback ?? m);
        const Icon = meta?.Icon ?? Wallet;
        const active = value === m;
        return (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(m)}
            className={cn(
              "flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-xs font-medium transition-colors",
              active
                ? "border-primary bg-primary/10 text-foreground shadow-sm"
                : "border-border text-muted-foreground hover:bg-secondary hover:text-foreground",
            )}
          >
            <Icon className="h-[18px] w-[18px]" />
            {text}
          </button>
        );
      })}
    </div>
  );
}
