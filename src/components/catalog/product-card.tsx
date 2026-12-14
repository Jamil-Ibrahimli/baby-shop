import Image from "next/image";
import { ImageIcon, Leaf } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { StarRating } from "@/components/product/star-rating";
import { WishlistHeart } from "./wishlist-heart";

export type CardBadge = {
  key: string;
  label: string;
  tone: "bundle" | "organic";
};

export type ProductCardProps = {
  productId: string;
  href: string;
  name: string;
  imageUrl: string | null;
  imageAlt: string;
  priceLabel: string;
  sizeLabel: string | null;
  badges: CardBadge[];
  isOrganic: boolean;
  ratingAvg: number | null;
  ratingCount: number;
  organicLabel: string;
  // Задел под скидки: показываются, только если переданы (данных о скидках пока нет).
  discountPercent?: number | null;
  oldPriceLabel?: string | null;
};

// Карточка товара: крупное фото, бейджи, «в избранное», состав, рейтинг (5 звёзд), цена.
// Вся карточка — ссылка на товар; сердечко — отдельная кнопка поверх.
//
// Мобильная раскладка (две колонки по ~170 px) — основная, десктоп её
// расширяет через sm:. На телефоне: название в ДВЕ строки (в одну влезало одно
// слово — «Набор…», «Кожаные…»), цена и старая цена не переносятся посреди
// числа, бейджи мельче, а строка «Органический хлопок» спрятана — её уже
// говорит бейдж «Органик» на фото.
export function ProductCard({
  productId,
  href,
  name,
  imageUrl,
  imageAlt,
  priceLabel,
  sizeLabel,
  badges,
  isOrganic,
  ratingAvg,
  ratingCount,
  organicLabel,
  discountPercent = null,
  oldPriceLabel = null,
}: ProductCardProps) {
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-border/70 bg-card shadow-sm transition-all duration-200 sm:rounded-3xl sm:hover:-translate-y-0.5 sm:hover:shadow-lg">
      <Link
        href={href}
        className="flex flex-1 flex-col outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        {/* Крупное фото */}
        <div className="relative aspect-square w-full overflow-hidden bg-muted">
          {imageUrl ? (
            <Image
              src={imageUrl}
              alt={imageAlt}
              fill
              sizes="(min-width: 1024px) 32vw, (min-width: 640px) 45vw, 50vw"
              className="object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="flex size-full items-center justify-center text-muted-foreground">
              <ImageIcon className="size-8" aria-hidden />
            </div>
          )}

          {/* Бейджи: скидка (задел) + комплект/органик */}
          {(discountPercent || badges.length > 0) && (
            <div className="absolute left-2 top-2 flex flex-col items-start gap-1 sm:left-3 sm:top-3 sm:gap-1.5">
              {discountPercent ? (
                <span className="inline-flex items-center rounded-full bg-red-500 px-2 py-0.5 text-[11px] font-semibold sm:px-2.5 sm:py-1 sm:text-xs text-white shadow-sm">
                  −{discountPercent}%
                </span>
              ) : null}
              {badges.map((b) => (
                <span
                  key={b.key}
                  className={cn(
                    "inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium shadow-sm sm:px-2.5 sm:py-1 sm:text-xs backdrop-blur-sm",
                    b.tone === "bundle"
                      ? "bg-secondary/90 text-secondary-foreground"
                      : "bg-[var(--primary-light)]/90 text-primary",
                  )}
                >
                  {b.label}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Текст */}
        <div className="flex flex-1 flex-col gap-1 p-3 sm:gap-1.5 sm:p-4">
          <h3 className="line-clamp-2 font-heading text-sm leading-snug font-bold text-foreground sm:text-base">
            {name}
          </h3>

          {sizeLabel && (
            <p className="text-xs text-muted-foreground">{sizeLabel}</p>
          )}

          {isOrganic && (
            <p className="hidden items-center gap-1 text-xs text-muted-foreground sm:flex">
              {organicLabel}
              <Leaf className="size-3.5 text-primary" aria-hidden />
            </p>
          )}

          {ratingCount > 0 && ratingAvg !== null && (
            <div className="flex items-center gap-1.5">
              <StarRating value={ratingAvg} size="size-3.5" />
              <span className="text-xs text-muted-foreground">
                {ratingAvg} ({ratingCount})
              </span>
            </div>
          )}

          {/* Цена (+ место под старую цену при скидке) */}
          <div className="mt-auto flex flex-wrap items-baseline gap-x-1.5 pt-1.5 sm:gap-x-2 sm:pt-2">
            <span className="whitespace-nowrap text-base font-extrabold text-primary sm:text-lg">
              {priceLabel}
            </span>
            {oldPriceLabel && (
              <span className="whitespace-nowrap text-xs text-muted-foreground line-through sm:text-sm">
                {oldPriceLabel}
              </span>
            )}
          </div>
        </div>
      </Link>

      {/* «В избранное» — поверх ссылки, отдельной кнопкой */}
      <div className="absolute right-2 top-2 sm:right-3 sm:top-3">
        <WishlistHeart productId={productId} />
      </div>
    </article>
  );
}
