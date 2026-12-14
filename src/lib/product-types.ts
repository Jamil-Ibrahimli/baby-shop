// Клиент-безопасные типы страницы товара (без prisma / server-only).
// Импортируются и серверным lib/product.ts, и клиентскими компонентами.
import type { SizeCode } from "@/lib/constants";

export type ProductVariantVM = {
  id: string;
  sizeCode: SizeCode;
  sizeLabel: string;
  heightMinCm: number | null;
  heightMaxCm: number | null;
  color: string;
  colorHex: string | null;
  priceMinor: number;
  compareAtMinor: number | null; // старая цена, если у варианта есть скидка
  discountPercent: number | null;
  stock: number;
  available: boolean; // isActive && stock > 0
};

// Фото к цвету не привязываются (решение 2026-12-14): галерея одна на товар.
export type ProductImageVM = { url: string; alt: string };

export type ReviewVM = {
  id: string;
  author: string | null;
  rating: number;
  title: string | null;
  body: string;
  createdAt: string; // ISO
  verified: boolean;
  /** Ответ магазина на отзыв (null — ответа нет). */
  reply: string | null;
  replyAt: string | null; // ISO
};

export type ProductDetailVM = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  composition: string | null;
  care: string | null;
  isBundle: boolean;
  bundleItems: string[];
  isOrganic: boolean;
  isHypoallergenic: boolean;
  cottonPercent: number | null;
  certifications: string[];
  categoryName: string | null;
  /** Путь для хлебных крошек: родительский раздел (если есть) → категория. */
  categoryPath: { name: string; slug: string }[];
  /** Добавлен за последние NEW_PRODUCT_DAYS дней — бейдж «NEW», как в каталоге. */
  isNew: boolean;
  images: ProductImageVM[];
  variants: ProductVariantVM[];
  priceFromMinor: number;
  reviews: ReviewVM[];
  ratingAvg: number | null;
  ratingCount: number;
  metaTitle: string | null;
  metaDescription: string | null;
};
