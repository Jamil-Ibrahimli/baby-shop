import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { Gift, ImageIcon, Leaf, Star } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ProductCardVM } from "@/lib/catalog";
import type { Locale } from "@/i18n/routing";
import { WishlistHeart } from "./wishlist-heart";

/** Сколько кружков цвета показываем, остальное — «+N». */
const MAX_SWATCHES = 4;

/** Пропорции фото, как у магазинов одежды (вертикальнее квадрата). */
const PHOTO_ASPECT = "aspect-[4/5]";

/**
 * Карточка товара — общая для каталога и полок главной.
 *
 * Принцип: товар главный, «коробки» вокруг нет. Фото на мягкой подложке со
 * скруглением, текст прямо под ним, без рамки и тени у карточки.
 *
 * - На фото бейджи-акции: «−N%» и «Новинка» — оба, если товар и со скидкой, и
 *   новый (просьба владельца: прятать одно из двух незачем). Признаки товара
 *   («Органик», «Комплект») — строкой со значками под названием, а не поверх фото.
 * - Второе фото товара проявляется при наведении (только устройства с мышью:
 *   hover в Tailwind 4 работает лишь при @media (hover: hover), на телефоне
 *   его нет). Одно фото — лёгкое приближение вместо смены.
 * - Кружки цветов — когда цветов два и больше: один цвет ничего не сообщает.
 * - Рейтинг компактный «★ 4,8 (12)», без отзывов не показывается.
 *
 * Вся карточка — ссылка; сердечко «в избранное» — отдельная кнопка поверх.
 */
export async function ProductCard({
  product: p,
  locale,
}: {
  product: ProductCardVM;
  locale: Locale;
}) {
  const t = await getTranslations("Catalog");

  const sizeLabel = p.sizeToLabel
    ? `${p.sizeFromLabel} – ${p.sizeToLabel}`
    : p.sizeFromLabel;
  const oldPrice =
    p.compareAtFromMinor !== null
      ? formatPrice(p.compareAtFromMinor, locale)
      : null;
  const onSale = Boolean(p.discountPercent);
  const swatches = p.colors.length > 1 ? p.colors : [];
  const extraColors = swatches.length - MAX_SWATCHES;

  return (
    <article className="group relative flex flex-col">
      <Link
        href={`/product/${p.slug}`}
        className="flex flex-1 flex-col rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        {/* Фото */}
        <div
          className={cn(
            "relative w-full overflow-hidden rounded-2xl bg-surface",
            PHOTO_ASPECT,
          )}
        >
          {p.imageUrl ? (
            <>
              <Image
                src={p.imageUrl}
                alt={p.imageAlt}
                fill
                sizes="(min-width: 1024px) 270px, (min-width: 640px) 45vw, 50vw"
                className={cn(
                  "object-cover transition-[opacity,scale] duration-500 motion-reduce:transition-none",
                  p.secondImageUrl
                    ? "group-hover:opacity-0"
                    : "group-hover:scale-[1.03]",
                )}
              />
              {p.secondImageUrl && (
                <Image
                  src={p.secondImageUrl}
                  alt=""
                  fill
                  sizes="(min-width: 1024px) 270px, (min-width: 640px) 45vw, 50vw"
                  className="object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100 motion-reduce:transition-none"
                />
              )}
            </>
          ) : (
            <div className="flex size-full items-center justify-center text-muted-foreground">
              <ImageIcon className="size-8" aria-hidden />
            </div>
          )}
        </div>

        {/* Бейджи-акции: скидка и новинка, если товар и то и другое — оба.
              Лежат ВНЕ контейнера фото: у того overflow-hidden (скругление
              снимка), а раскачанная бирка должна выходить за край карточки.
              Отсчёт — от <article>, фото стоит в нём первым. z-10 — поверх
              соседних карточек и подписей. */}
        {(onSale || p.isNew) && (
          <div className="pointer-events-none absolute top-1.5 left-2 z-10 flex flex-col items-start gap-1 sm:top-2 sm:left-3">
            {onSale && <SaleTag percent={p.discountPercent!} />}
            {/* «Новинка» солнечно-жёлтая: бирюза и розовый — цвета самого сайта,
                  и бейдж в них сливался; красный занят скидкой. Тёмный текст —
                  контраст выше 4.5. Форма — розетка с волнистым краем. */}
            {p.isNew && <NewRosette label={t("Card.new")} />}
          </div>
        )}

        {/* Текст */}
        <div className="flex flex-1 flex-col gap-1 px-0.5 pt-2.5 sm:pt-3">
          {swatches.length > 0 && (
            <div className="mb-0.5 flex items-center gap-1">
              <span className="sr-only">
                {t("Card.colors", {
                  list: swatches.map((c) => c.name).join(", "),
                })}
              </span>
              {swatches.slice(0, MAX_SWATCHES).map((c) => (
                <span
                  key={c.key}
                  aria-hidden
                  title={c.name}
                  className="size-3 rounded-full border border-black/10 dark:border-white/20"
                  // Цвета без HEX — нейтральный серый: кружок есть, просто без оттенка.
                  style={{ backgroundColor: c.hex ?? "var(--muted)" }}
                />
              ))}
              {extraColors > 0 && (
                <span aria-hidden className="text-[11px] text-muted-foreground">
                  +{extraColors}
                </span>
              )}
            </div>
          )}

          <h3 className="line-clamp-2 text-sm leading-snug font-medium text-foreground sm:text-[15px]">
            {p.name}
          </h3>

          {(p.isOrganic || p.isBundle) && (
            <p className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-muted-foreground">
              {p.isOrganic && (
                <span className="inline-flex items-center gap-1">
                  <Leaf className="size-3.5 text-primary" aria-hidden />
                  {t("Card.organic")}
                </span>
              )}
              {p.isBundle && (
                <span className="inline-flex items-center gap-1">
                  <Gift className="size-3.5 text-secondary" aria-hidden />
                  {t("Card.bundle")}
                </span>
              )}
            </p>
          )}

          {sizeLabel && (
            <p className="text-xs text-muted-foreground">{sizeLabel}</p>
          )}

          {p.ratingCount > 0 && p.ratingAvg !== null && (
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <Star
                className="size-3.5 fill-amber-400 text-amber-400"
                aria-hidden
              />
              <span className="font-semibold text-foreground">
                {p.ratingAvg.toLocaleString(locale)}
              </span>
              <span>({p.ratingCount})</span>
              <span className="sr-only">
                {t("Card.rating", { value: p.ratingAvg, count: p.ratingCount })}
              </span>
            </p>
          )}

          {/* Цена всегда последней строкой и прижата к низу — в ряду карточек цены
              стоят на одной линии, даже если у соседа есть рейтинг. */}
          <div className="mt-auto flex flex-wrap items-baseline gap-x-2 pt-1">
            <span
              className={cn(
                "text-base font-bold whitespace-nowrap sm:text-lg",
                onSale ? "text-red-600 dark:text-red-400" : "text-foreground",
              )}
            >
              {t("priceFrom", { price: formatPrice(p.priceFromMinor, locale) })}
            </span>
            {oldPrice && (
              <span className="text-xs whitespace-nowrap text-muted-foreground line-through sm:text-sm">
                {oldPrice}
              </span>
            )}
          </div>
        </div>
      </Link>

      {/* «В избранное» — поверх ссылки, отдельной кнопкой */}
      <div className="absolute top-2 right-2 sm:top-3 sm:right-3">
        <WishlistHeart productId={p.id} />
      </div>
    </article>
  );
}

/**
 * Скидка в виде красного ценника-бирки: левый край заострён, в нём сквозная
 * «дырочка» под верёвочку — через неё видно фото. Форма — clip-path, дырочка —
 * маска с прозрачным кругом. Тень даём фильтром на обёртке: обычная box-shadow
 * обрезалась бы вместе с формой.
 */
export function SaleTag({ percent }: { percent: number }) {
  return (
    // data-sale-tag + --tag-swing: бирка качается от прокрутки вокруг своей
    // дырочки (origin — центр дырочки), угол считает SaleTagSwing.
    <span
      data-sale-tag
      className="block origin-[10px_50%] [rotate:var(--tag-swing,0deg)] drop-shadow-[0_1px_2px_rgb(0_0_0/0.25)] sm:origin-[11px_50%]"
    >
      <span className="flex h-6 items-center bg-red-500 pr-2 pl-4 text-xs font-extrabold text-white [clip-path:polygon(9px_0,100%_0,100%_100%,9px_100%,0_50%)] [mask-image:radial-gradient(circle_at_10px_50%,transparent_3px,#000_3.5px)] sm:h-7 sm:pr-2.5 sm:pl-[18px] sm:text-sm sm:[mask-image:radial-gradient(circle_at_11px_50%,transparent_3px,#000_3.5px)]">
        −{percent}%
      </span>
    </span>
  );
}

/**
 * Контур «розетки» для бейджа «Новинка»: круг с мягкими волнами по краю
 * (как у облачка-маскота), а не острыми лучами. Радиус колеблется по косинусу:
 * 16 мелких волн глубиной 1.5% — фигурный край заметен, но спокойный.
 * Считается один раз при загрузке модуля; проценты — от квадрата бейджа.
 */
const ROSETTE_WAVES = 16;
const ROSETTE_POINTS = 96;
const ROSETTE_CLIP = `polygon(${Array.from(
  { length: ROSETTE_POINTS },
  (_, i) => {
    const angle = (i / ROSETTE_POINTS) * 2 * Math.PI;
    const r = 48.5 + 1.5 * Math.cos(ROSETTE_WAVES * angle);
    const x = (50 + r * Math.cos(angle)).toFixed(2);
    const y = (50 + r * Math.sin(angle)).toFixed(2);
    return `${x}% ${y}%`;
  },
).join(", ")})`;

/**
 * «Новинка» — небольшая жёлтая розетка с волнистым краем, без наклона.
 * Пробовали колючее «солнышко»-бум: закрывало треть фото на телефоне и
 * выглядело как ценник дискаунтера рядом с мягким стилем сайта.
 * Тень — фильтром на обёртке (clip-path обрезал бы box-shadow).
 */
export function NewRosette({ label }: { label: string }) {
  return (
    <span className="drop-shadow-[0_1px_2px_rgb(0_0_0/0.2)]">
      <span
        className="flex size-12 items-center justify-center bg-amber-300 text-center text-[11px] leading-none font-extrabold tracking-wide text-amber-950 sm:size-14 sm:text-xs"
        style={{ clipPath: ROSETTE_CLIP }}
      >
        {label}
      </span>
    </span>
  );
}
