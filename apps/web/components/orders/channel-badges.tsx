import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";

// Online = guest ordered via website/QR; Offline = entered by staff.
export function ChannelBadge({ channel }: { channel: "STAFF" | "ONLINE" }) {
  const { t } = useI18n();
  const online = channel === "ONLINE";
  return (
    <Badge
      variant="secondary"
      className={cn(
        "font-normal",
        online ? "bg-primary/10 text-primary" : "bg-secondary text-muted-foreground",
      )}
    >
      {online ? t("channel.online") : t("channel.offline")}
    </Badge>
  );
}

export const ORDER_TYPE_KEY: Record<string, string> = {
  DINE_IN: "orderType.dineIn",
  TAKEAWAY: "orderType.takeaway",
  DELIVERY: "orderType.delivery",
  DRIVE_THRU: "orderType.driveThru",
  QR_ORDER: "orderType.qrOrder",
  KIOSK: "orderType.kiosk",
  PHONE: "orderType.phone",
};

export function TypeBadge({ type }: { type: string }) {
  const { t } = useI18n();
  const key = ORDER_TYPE_KEY[type];
  return (
    <Badge variant="secondary" className="font-normal">
      {key ? t(key) : type.replace("_", " ")}
    </Badge>
  );
}
