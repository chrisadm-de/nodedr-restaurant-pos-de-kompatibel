"use client";

import { RefreshCw } from "lucide-react";
import { ApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/context";
import { cn } from "@/lib/utils";

type Translate = (key: string, vars?: Record<string, string | number>) => string;

/** Plain-language reason a request failed, naming a permission problem as one.
 * `what` is display text already run through t(). */
export function describeLoadError(error: unknown, what: string, t: Translate): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return t("queryError.session", { what });
    if (error.status === 403) return t("queryError.forbidden", { what });
    if (error.status >= 500) return t("queryError.server", { what });
    return error.message || t("queryError.failed", { what });
  }
  return t("queryError.network", { what });
}

// Shown in place of a list/grid whose request failed, so a failure is never
// mistaken for "nothing here yet". Always offers a retry.
export function QueryError({
  error,
  what: whatKey,
  onRetry,
  retrying = false,
  className,
}: {
  error: unknown;
  /** i18n key for the thing that failed to load, e.g. "what.theMenu". */
  what: string;
  onRetry: () => void;
  retrying?: boolean;
  className?: string;
}) {
  const { t } = useI18n();
  const what = t(whatKey);
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center gap-3 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-8 text-center",
        className,
      )}
    >
      <p className="max-w-sm text-sm text-foreground">{describeLoadError(error, what, t)}</p>
      <Button type="button" variant="outline" className="h-11 px-4" disabled={retrying} onClick={onRetry}>
        <RefreshCw className={cn("h-4 w-4", retrying && "animate-spin")} aria-hidden />
        {retrying ? t("common.retrying") : t("common.tryAgain")}
      </Button>
    </div>
  );
}
