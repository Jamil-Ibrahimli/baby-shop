import { getTranslations } from "next-intl/server";
import { getCatalogProducts } from "@/lib/catalog";
import type { CatalogFilters } from "@/lib/catalog-shared";
import type { Locale } from "@/i18n/routing";
import { ProductCard } from "./product-card";
import { CatalogEmpty } from "./catalog-empty";

// Асинхронная сетка: тянет товары по фильтрам. Внутри Suspense — пока грузится,
// показывается ProductGridSkeleton (см. страницу каталога).
export async function ProductGrid({
  filters,
  locale,
}: {
  filters: CatalogFilters;
  locale: Locale;
}) {
  const t = await getTranslations("Catalog");
  const products = await getCatalogProducts(filters, locale);

  if (products.length === 0) {
    return <CatalogEmpty />;
  }

  return (
    <div>
      <p className="mb-4 text-sm text-muted-foreground">
        {t("found", { count: products.length })}
      </p>
      <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:gap-x-4 sm:gap-y-8 lg:grid-cols-3">
        {products.map((p) => (
          <ProductCard key={p.id} product={p} locale={locale} />
        ))}
      </div>
    </div>
  );
}
