import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ChevronRight, Star } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { getRelatedProducts } from "@/lib/catalog";
import {
  ProductCard,
  NewRosette,
  SaleTag,
} from "@/components/catalog/product-card";
import { WishlistHeart } from "@/components/catalog/wishlist-heart";
import { SelectedColorProvider } from "@/components/product/selected-color";
import type { ProductVariantVM } from "@/lib/product-types";
import { hasLocale } from "next-intl";
import { routing, type Locale } from "@/i18n/routing";
import { getProductBySlug, productExists } from "@/lib/product";
import { getCartQuantitiesByVariant } from "@/lib/cart";
import { ProductGallery } from "@/components/product/product-gallery";
import { ProductVariantSelector } from "@/components/product/product-variant-selector";
import { SizeGuideDialog } from "@/components/product/size-guide-dialog";
import { ProductDetails } from "@/components/product/product-details";
import { BundleContents } from "@/components/product/bundle-contents";
import { StickyBuyPanel } from "@/components/product/sticky-buy-panel";
import { ProductReviews } from "@/components/product/product-reviews";
import { ScrollToHash } from "@/components/scroll-to-hash";
import { ProductSkeleton } from "@/components/product/product-skeleton";

type PageParams = { params: Promise<{ locale: string; slug: string }> };

function resolveLocale(locale: string): Locale {
  return hasLocale(routing.locales, locale) ? locale : routing.defaultLocale;
}

export async function generateMetadata({
  params,
}: PageParams): Promise<Metadata> {
  const { locale, slug } = await params;
  const product = await getProductBySlug(slug, resolveLocale(locale));
  if (!product) return {};
  const image = product.images[0]?.url;
  return {
    title: product.metaTitle ?? product.name,
    description: product.metaDescription ?? product.description ?? undefined,
    openGraph: image ? { images: [image] } : undefined,
  };
}

export default async function ProductPage({ params }: PageParams) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const loc = resolveLocale(locale);

  // Проверка существования ДО стриминга — гарантирует корректный HTTP 404.
  if (!(await productExists(slug))) notFound();

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-6 sm:px-6 sm:py-8">
      {/* На телефоне сверху без отступа: фото во всю ширину встаёт прямо под шапку. */}
      {/* Данные грузятся внутри Suspense → скелетон при переходе. */}
      <Suspense fallback={<ProductSkeleton />}>
        <ProductContent slug={slug} locale={loc} />
      </Suspense>
    </main>
  );
}

async function ProductContent({
  slug,
  locale,
}: {
  slug: string;
  locale: Locale;
}) {
  const product = await getProductBySlug(slug, locale);
  // Товар точно существует (проверено выше), но на всякий случай:
  if (!product) notFound();

  // Что из этого товара уже в корзине — чтобы кнопка знала свой предел.
  // router.refresh() после добавления перечитывает эти числа.
  const inCart = await getCartQuantitiesByVariant(
    product.variants.map((v) => v.id),
  );
  const t = await getTranslations("Product");
  const tCatalog = await getTranslations("Catalog");

  // Скидка на фото — по тому же правилу, что в каталоге и у цены «от»:
  // вариант с самой низкой ценой, при равных ценах — с большей скидкой.
  const salePercent =
    product.variants
      .filter((v) => v.priceMinor === product.priceFromMinor)
      .reduce<ProductVariantVM | null>(
        (best, v) =>
          (v.discountPercent ?? 0) > (best?.discountPercent ?? 0) ? v : best,
        null,
      )?.discountPercent ?? null;
  // Единственный цвет выбирается сам (если он в наличии) — и в блоке выбора,
  // и в плашке на фото: выбирать всё равно не из чего.
  const colorNames = [...new Set(product.variants.map((v) => v.color))];
  const onlyColor =
    colorNames.length === 1 && product.variants.some((v) => v.available)
      ? {
          name: colorNames[0],
          hex: product.variants[0].colorHex,
        }
      : null;

  const badges =
    salePercent !== null || product.isNew ? (
      <>
        {salePercent !== null && <SaleTag percent={salePercent} />}
        {product.isNew && <NewRosette label={tCatalog("Card.new")} />}
      </>
    ) : null;

  return (
    <>
      {/* Широкий экран: слева фото и отзывы листаются вместе со страницей,
          справа покупка ЕДЕТ С НИМИ, пока не покажется её низ, и дальше стоит
          (см. StickyBuyPanel). Раньше тут были две независимые области
          прокрутки: колесо над одной половиной другую не двигало — от этого
          отказались, правая половина должна подниматься вместе с левой.
          Телефон: колонка одна, поэтому левая обёртка становится «прозрачной»
          (display:contents) — её дети встают в общую сетку, и порядок задаётся
          order-*: фото → покупка → отзывы. */}
      <SelectedColorProvider initial={onlyColor}>
        <div className="grid gap-8 lg:grid-cols-2 lg:items-start">
          <div className="contents lg:block">
            <div className="order-1">
              <ProductGallery images={product.images} badges={badges} />
            </div>

            <div className="order-3 lg:mt-8">
              {/* Доезжаем до отзыва из уведомления — здесь, ВНУТРИ готового
                  содержимого: снаружи Suspense элемента ещё нет. */}
              <ScrollToHash />
              <ProductReviews
                productId={product.id}
                reviews={product.reviews}
                ratingAvg={product.ratingAvg}
                ratingCount={product.ratingCount}
                locale={locale}
              />
            </div>
          </div>

          <StickyBuyPanel className="order-2 flex flex-col gap-6">
            <div>
              {/* Хлебные крошки: раздел кликабелен — вернуться к похожим.
                  Название товара в крошки не дублируем: оно прямо ниже. */}
              <nav
                aria-label={tCatalog("Breadcrumbs.label")}
                className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground"
              >
                <Link href="/" className="hover:text-foreground">
                  {tCatalog("Breadcrumbs.home")}
                </Link>
                {product.categoryPath.map((c) => (
                  <span key={c.slug} className="flex items-center gap-1">
                    <ChevronRight className="size-3.5" aria-hidden />
                    <Link
                      href={{
                        pathname: "/catalog",
                        query: { category: c.slug },
                      }}
                      className="hover:text-foreground"
                    >
                      {c.name}
                    </Link>
                  </span>
                ))}
              </nav>
              <div className="mt-2 flex items-start justify-between gap-3">
                <h1 className="text-2xl font-semibold sm:text-3xl">
                  {product.name}
                </h1>
                <div className="shrink-0">
                  <WishlistHeart productId={product.id} />
                </div>
              </div>
              {/* Рейтинг — ссылкой к отзывам. Нет отзывов — строки нет:
                  «0 отзывов» под названием только отпугивает. */}
              {product.ratingCount > 0 && product.ratingAvg !== null && (
                <a
                  href="#reviews"
                  className="mt-2 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
                >
                  <Star
                    className="size-4 fill-amber-400 text-amber-400"
                    aria-hidden
                  />
                  {t("ratingLink", {
                    // В ru и az дробная часть отделяется запятой.
                    avg: product.ratingAvg.toFixed(1).replace(".", ","),
                    count: product.ratingCount,
                  })}
                </a>
              )}
            </div>

            <ProductVariantSelector
              variants={product.variants}
              priceFromMinor={product.priceFromMinor}
              locale={locale}
              inCart={inCart}
              sizeGuideSlot={<SizeGuideDialog locale={locale} />}
            />

            <BundleContents items={product.bundleItems} />

            <ProductDetails product={product} />
          </StickyBuyPanel>
        </div>
      </SelectedColorProvider>

      {/* Похожие товары грузятся отдельно: страница не ждёт этот запрос. */}
      <Suspense fallback={null}>
        <RelatedProducts
          productId={product.id}
          categorySlugs={product.categoryPath.map((c) => c.slug).reverse()}
          locale={locale}
        />
      </Suspense>
    </>
  );
}

async function RelatedProducts({
  productId,
  categorySlugs,
  locale,
}: {
  productId: string;
  /** Сначала своя категория, потом родительская — добор, если мало. */
  categorySlugs: string[];
  locale: Locale;
}) {
  if (categorySlugs.length === 0) return null;
  const products = await getRelatedProducts(productId, categorySlugs, locale);
  if (products.length === 0) return null;
  const t = await getTranslations("Product");

  return (
    <section className="mt-14 sm:mt-20">
      <h2 className="mb-4 font-heading text-xl font-bold sm:text-2xl">
        {t("related")}
      </h2>
      <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:gap-x-4 sm:gap-y-8 lg:grid-cols-4">
        {products.map((p) => (
          <ProductCard key={p.id} product={p} locale={locale} />
        ))}
      </div>
    </section>
  );
}
