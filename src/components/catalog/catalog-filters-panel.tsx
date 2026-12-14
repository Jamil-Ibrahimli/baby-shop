"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { SlidersHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { CatalogFilters } from "./catalog-filters";
import type { CatalogFilters as Filters, CategoryNode } from "@/lib/catalog-shared";
import type { Locale } from "@/i18n/routing";

type Props = {
  locale: Locale;
  categoryTree: CategoryNode[];
  priceBounds: { min: number; max: number };
  filters: Filters;
  /** desktop — постоянный сайдбар (lg+); mobile — кнопка и лист снизу (до lg). */
  variant: "desktop" | "mobile";
  /** Сколько фильтров применено — число на кнопке, чтобы было видно без открытия. */
  activeCount?: number;
};

// Десктоп: постоянный сайдбар. Мобильный: кнопка + лист, выезжающий СНИЗУ —
// так фильтры открываются под большим пальцем, как в приложениях магазинов
// (раньше панель выезжала слева во весь рост). Две части рендерятся в разных
// местах страницы: кнопка живёт в липкой панели над товарами.
export function CatalogFiltersPanel({ variant, activeCount = 0, ...props }: Props) {
  const t = useTranslations("Catalog");
  const [open, setOpen] = useState(false);

  // Ремоунт CatalogFilters при смене принятых фильтров (URL) сбрасывает
  // локальное состояние на новые значения — вместо синхронизации через useEffect.
  const appliedKey = JSON.stringify(props.filters);

  if (variant === "desktop") {
    return (
      <aside className="hidden lg:block">
        <div className="sticky top-6 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <CatalogFilters key={appliedKey} {...props} />
        </div>
      </aside>
    );
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        className={cn(
          buttonVariants({ variant: "outline" }),
          "h-10 w-full rounded-full bg-card",
        )}
      >
        <SlidersHorizontal className="size-4" aria-hidden />
        {t("openFilters")}
        {activeCount > 0 && (
          <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-semibold text-primary-foreground">
            {activeCount}
          </span>
        )}
      </SheetTrigger>
      <SheetContent
        side="bottom"
        className="max-h-[85dvh] gap-0 overflow-y-auto rounded-t-3xl px-5 pt-3 pb-0"
      >
        {/* «Ручка» листа — привычный знак, что это выезжающая панель. */}
        <div aria-hidden className="mx-auto mb-3 h-1.5 w-10 shrink-0 rounded-full bg-muted" />
        <SheetHeader className="p-0">
          <SheetTitle className="text-lg font-bold">{t("Filters.heading")}</SheetTitle>
        </SheetHeader>
        <div className="mt-4">
          <CatalogFilters
            key={appliedKey}
            {...props}
            withHeader={false}
            stickyApply
            onApplied={() => setOpen(false)}
          />
        </div>
      </SheetContent>
    </Sheet>
  );
}
