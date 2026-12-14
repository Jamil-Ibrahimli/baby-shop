import { Suspense } from "react";
import { setRequestLocale, getTranslations } from "next-intl/server";
import { hasLocale } from "next-intl";
import { Home, ChevronRight } from "lucide-react";
import { routing, type Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import {
  parseFilters,
  getCategoryTree,
  getPriceBounds,
} from "@/lib/catalog";
import type { CategoryNode } from "@/lib/catalog-shared";
import { CatalogFiltersPanel } from "@/components/catalog/catalog-filters-panel";
import { CatalogSort } from "@/components/catalog/catalog-sort";
import { ActiveFilters } from "@/components/catalog/active-filters";
import { TrustBar } from "@/components/catalog/trust-bar";
import { ProductGrid } from "@/components/catalog/product-grid";
import { ProductGridSkeleton } from "@/components/catalog/product-grid-skeleton";
import { CloudMascot } from "@/components/brand/cloud-mascot";

// Локализованное имя категории по slug (для чипса активного фильтра).
function findCategoryName(nodes: CategoryNode[], slug: string): string | null {
  for (const n of nodes) {
    if (n.slug === slug) return n.name;
    const inChild = findCategoryName(n.children, slug);
    if (inChild) return inChild;
  }
  return null;
}

export default async function CatalogPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const loc: Locale = hasLocale(routing.locales, locale)
    ? locale
    : routing.defaultLocale;

  const sp = await searchParams;
  const filters = parseFilters(sp);
  const t = await getTranslations("Catalog");

  const [categoryTree, boundsMinor] = await Promise.all([
    getCategoryTree(loc),
    getPriceBounds(),
  ]);
  const priceBounds = {
    min: Math.floor(boundsMinor.min / 100),
    max: Math.ceil(boundsMinor.max / 100),
  };
  const categoryName = filters.category
    ? findCategoryName(categoryTree, filters.category)
    : null;

  // Число применённых фильтров — на кнопке «Фильтры» в мобильной панели.
  const activeCount =
    (filters.category ? 1 : 0) +
    filters.sizes.length +
    filters.safety.length +
    (filters.onSale ? 1 : 0) +
    (filters.minPrice !== undefined || filters.maxPrice !== undefined ? 1 : 0);

  // Смена фильтров меняет key → Suspense показывает скелетоны, пока грузится сетка.
  const suspenseKey = JSON.stringify(filters);

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">
      {/* Хлебные крошки — на телефоне скрыты: путь «Главная → Каталог» и так
          даёт нижняя панель, а строка съедала место над товарами. */}
      <nav
        aria-label="breadcrumb"
        className="mb-4 hidden flex-wrap items-center gap-1.5 text-xs text-muted-foreground sm:flex"
      >
        <Link href="/" className="inline-flex items-center gap-1 hover:text-foreground">
          <Home className="size-3.5" aria-hidden />
          {t("Breadcrumbs.home")}
        </Link>
        <ChevronRight className="size-3.5" aria-hidden />
        <Link href="/catalog" className="hover:text-foreground">
          {t("title")}
        </Link>
        <ChevronRight className="size-3.5" aria-hidden />
        <span className="text-foreground">{t("subtitle")}</span>
      </nav>

      {/* Заголовок с маскотом */}
      <header className="mb-4 flex items-center gap-3 sm:mb-6 sm:gap-4">
        <CloudMascot className="size-11 shrink-0 sm:size-16" />
        <div>
          <h1 className="font-heading text-2xl font-extrabold sm:text-4xl">
            {t("heading")}
          </h1>
          <p className="mt-1 hidden text-sm text-muted-foreground sm:block">{t("lead")}</p>
        </div>
      </header>

      {/* Панель-подложка: фильтры + товары + плашка доверия на одном мягком фоне.
          Без рамки и тени — глубину дают белые карточки поверх подложки
          (тот же приём, что в админке: bg-surface + белые карточки).
          На телефоне подложки нет: её отступы съедали ширину, а двум колонкам
          карточек каждый пиксель нужен. */}
      <div className="sm:rounded-3xl sm:bg-surface sm:p-5">
        <div className="grid gap-5 lg:grid-cols-[260px_1fr] lg:gap-6">
          <CatalogFiltersPanel
            variant="desktop"
            locale={loc}
            categoryTree={categoryTree}
            priceBounds={priceBounds}
            filters={filters}
          />
          <section>
            {/* Мобильная панель «Фильтры · Сортировка» — липкая. Встаёт под
                шапку, а когда шапка уехала при прокрутке вниз (атрибут
                data-header-hidden ставит HidingHeader), поднимается к краю. */}
            <div className="sticky top-[var(--header-h,3.5rem)] z-30 -mx-4 mb-3 flex gap-2 bg-background/95 px-4 py-2 backdrop-blur transition-[top] duration-300 motion-reduce:transition-none sm:mx-0 sm:rounded-2xl sm:bg-surface/95 sm:px-0 lg:hidden [[data-header-hidden=true]_&]:top-0">
              <div className="flex-1">
                <CatalogFiltersPanel
                  variant="mobile"
                  activeCount={activeCount}
                  locale={loc}
                  categoryTree={categoryTree}
                  priceBounds={priceBounds}
                  filters={filters}
                />
              </div>
              <CatalogSort current={filters.sort} compact className="h-10 flex-1" />
            </div>
            {/* Чипсы применённых фильтров на телефоне — отдельной строкой;
                пустая строка схлопывается (empty:hidden). */}
            <div className="mb-3 empty:hidden lg:hidden">
              <ActiveFilters
                filters={filters}
                categoryName={categoryName}
                locale={loc}
              />
            </div>

            {/* Тулбар десктопа: активные фильтры + сортировка */}
            <div className="mb-4 hidden flex-wrap items-center justify-between gap-3 lg:flex">
              <ActiveFilters
                filters={filters}
                categoryName={categoryName}
                locale={loc}
              />
              <div className="ml-auto">
                <CatalogSort current={filters.sort} />
              </div>
            </div>

            <Suspense key={suspenseKey} fallback={<ProductGridSkeleton />}>
              <ProductGrid filters={filters} locale={loc} />
            </Suspense>
          </section>
        </div>

        <TrustBar />
      </div>
    </main>
  );
}
