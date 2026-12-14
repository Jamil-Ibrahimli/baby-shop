"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { ArrowUpDown, ChevronDown } from "lucide-react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { SORT_OPTIONS, DEFAULT_SORT } from "@/lib/catalog-shared";
import { cn } from "@/lib/utils";

// Сортировка каталога через URL (?sort=). Значение по умолчанию не пишем в URL.
export function CatalogSort({
  current,
  className,
  compact = false,
}: {
  current: string;
  /** Высота/ширина под место: в мобильной панели — во всю ширину, как кнопка «Фильтры». */
  className?: string;
  /**
   * Компактный вид для мобильной панели: иконка + короткая подпись
   * («Популярные»). Полная «Сначала популярные» в половину экрана не влезала
   * и обрезалась посреди слова. Сам выбор — тот же нативный select (на
   * телефоне системный список удобнее), только прозрачный поверх подписи.
   */
  compact?: boolean;
}) {
  const t = useTranslations("Catalog.Sort");
  const sp = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  function change(value: string) {
    const params = new URLSearchParams(sp.toString());
    if (value === DEFAULT_SORT) params.delete("sort");
    else params.set("sort", value);
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  if (compact) {
    return (
      <div
        className={cn(
          "relative rounded-full has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
          className,
        )}
      >
        <span
          aria-hidden
          className="pointer-events-none flex h-full items-center justify-center gap-2 rounded-full border border-border bg-card px-3 text-sm font-medium shadow-xs"
        >
          <ArrowUpDown className="size-4 shrink-0 text-primary" />
          <span className="truncate">{t(`short.${current}`)}</span>
        </span>
        <select
          aria-label={t("label")}
          value={current}
          onChange={(e) => change(e.target.value)}
          className="absolute inset-0 size-full cursor-pointer appearance-none opacity-0"
        >
          {SORT_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {t(s)}
            </option>
          ))}
        </select>
      </div>
    );
  }

  return (
    <div className={cn("relative", className)}>
      <select
        aria-label={t("label")}
        value={current}
        onChange={(e) => change(e.target.value)}
        className="h-full min-h-9 w-full appearance-none rounded-full border border-border bg-card py-1 pr-9 pl-4 text-sm shadow-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:w-auto"
      >
        {SORT_OPTIONS.map((s) => (
          <option key={s} value={s}>
            {t(s)}
          </option>
        ))}
      </select>
      <ChevronDown
        className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
    </div>
  );
}
