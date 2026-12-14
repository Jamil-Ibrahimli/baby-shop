"use client";

import { useOptimistic, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { cn } from "@/lib/utils";

// Переключатель языка: сегмент из коротких кодов (RU / AZ), активный залит цветом бренда.
// Текущий путь сохраняется, меняется только локаль (next-intl помнит выбор в cookie).
//
// Плавность. Страница на другом языке собирается на сервере, это занимает
// заметную долю секунды. Чтобы переключатель не выглядел зависшим:
// (1) заливка переезжает на нажатый язык СРАЗУ (useOptimistic) и едет
//     плавно — это отдельная «таблетка» под кнопками, а не фон кнопки;
// (2) прокрутка не сбрасывается в начало (scroll: false) — человек остаётся
//     там, где читал;
// (3) фильтры каталога и прочие параметры адреса (?sale=1…) не теряются.
export function LocaleSwitcher() {
  const t = useTranslations("LocaleSwitcher");
  const activeLocale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [shownLocale, setShownLocale] = useOptimistic(activeLocale);
  const shownIndex = Math.max(
    0,
    routing.locales.indexOf(shownLocale as (typeof routing.locales)[number]),
  );

  function switchTo(locale: (typeof routing.locales)[number]) {
    // Параметры читаем в момент нажатия, а не хуком useSearchParams: тот
    // потребовал бы Suspense вокруг шапки на каждой статической странице.
    const search = window.location.search;
    startTransition(() => {
      setShownLocale(locale);
      router.replace(`${pathname}${search}`, { locale, scroll: false });
    });
  }

  return (
    <div
      className="relative inline-grid grid-flow-col auto-cols-fr items-center rounded-full border border-border bg-card p-0.5"
      role="group"
      aria-label={t("label")}
      aria-busy={isPending || undefined}
    >
      {/* Заливка активного языка — едет под кнопками. */}
      <span
        aria-hidden
        className="absolute inset-y-0.5 left-0.5 rounded-full bg-primary transition-transform duration-300 ease-out motion-reduce:transition-none"
        style={{
          width: `calc((100% - 0.25rem) / ${routing.locales.length})`,
          transform: `translateX(${shownIndex * 100}%)`,
        }}
      />
      {routing.locales.map((locale) => {
        const isActive = locale === shownLocale;
        return (
          <button
            key={locale}
            type="button"
            disabled={isPending || isActive}
            aria-current={isActive ? "true" : undefined}
            title={t(locale)}
            onClick={() => switchTo(locale)}
            className={cn(
              "relative min-w-9 rounded-full px-2.5 py-1 text-xs font-semibold uppercase transition-colors duration-300",
              isActive
                ? "text-primary-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {locale}
            <span className="sr-only"> — {t(locale)}</span>
          </button>
        );
      })}
    </div>
  );
}
