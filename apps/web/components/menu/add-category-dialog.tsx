"use client";

import { useState } from "react";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useCreateCategory } from "@/hooks/use-menu";
import { ApiError } from "@/lib/api";
import { useI18n } from "@/lib/i18n/context";

export function AddCategoryDialog({ branchId }: { branchId: string | null }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [showOnWebsite, setShowOnWebsite] = useState(true);
  const createCategory = useCreateCategory(branchId);

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createCategory.mutate(
      { name, sortOrder: 0, isActive: true, showOnWebsite },
      {
        onSuccess: () => {
          toast.success(t("menu.cat.added", { name }));
          setOpen(false);
          setName("");
          setShowOnWebsite(true);
        },
        onError: (err) =>
          toast.error(err instanceof ApiError ? err.message : t("menu.cat.couldNotAdd")),
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button variant="outline" size="sm">
            {t("menu.cat.addCategory")}
          </Button>
        }
      />
      <DialogContent>
        <form onSubmit={onSubmit}>
          <DialogHeader>
            <DialogTitle>{t("menu.cat.newCategory")}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-2 py-4">
            <Label htmlFor="category-name">{t("menu.cat.name")}</Label>
            <Input
              id="category-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("menu.cat.namePlaceholder")}
              required
              autoFocus
            />
          </div>
          <label className="mb-4 flex min-h-12 items-center justify-between gap-4 rounded-lg border border-border px-3 py-2">
            <span className="flex flex-col">
              <span className="text-sm font-medium text-foreground">{t("menu.cat.showOnWebsite")}</span>
              <span className="text-xs text-muted-foreground">
                {t("menu.cat.showOnWebsiteHint")}
              </span>
            </span>
            <Switch checked={showOnWebsite} onCheckedChange={setShowOnWebsite} aria-label={t("menu.cat.showOnWebsite")} />
          </label>
          <DialogFooter>
            <Button type="submit" disabled={createCategory.isPending}>
              {createCategory.isPending ? t("menu.item.adding") : t("menu.cat.addCategory")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
