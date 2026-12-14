import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { ChevronRight, Shirt } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { getCategoryTree } from "@/lib/catalog";
import type { CategoryNode } from "@/lib/catalog-shared";
import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils";

// Плитки корневых категорий: короткий путь в каталог с уже выбранным фильтром.
// Подзаголовок плитки — вложенные категории, чтобы было понятно, что внутри.
// Пастельные фоны чередуются по кругу (все — токены бренда).
const TONES = [
  "bg-primary-light",
  "bg-secondary-light",
  "bg-accent",
  "bg-surface",
] as const;

export async function CategoryTiles({ locale }: { locale: Locale }) {
  const [t, tree] = await Promise.all([
    getTranslations("Home"),
    getCategoryTree(locale),
  ]);

  if (tree.length === 0) return null;

  // Фото загружено хотя бы у одного раздела — все плитки становятся карточками
  // с картинкой (у раздела без фото на её месте пастельный блок с иконкой),
  // чтобы ряд был ровным. Ни одного фото — прежние компактные текстовые плитки.
  const withPhotos = tree.some((node) => node.imageUrl);

  return (
    <section>
      <div className="mb-4">
        <h2 className="font-heading text-xl font-bold sm:text-2xl">
          {t("categoriesTitle")}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("categoriesLead")}
        </p>
      </div>

      {withPhotos ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {tree.map((node, i) => (
            <PhotoTile
              key={node.slug}
              node={node}
              tone={TONES[i % TONES.length]}
            />
          ))}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {tree.map((node, i) => (
            <TextTile
              key={node.slug}
              node={node}
              tone={TONES[i % TONES.length]}
            />
          ))}
        </div>
      )}
    </section>
  );
}

/**
 * Плитка с фото во всю площадь, без рамки. Подпись (название + подкатегории)
 * на белой плашке ВЫЕЗЖАЕТ снизу при наведении, вместе с тенью.
 * Только на устройствах с мышью: на телефоне наведения нет, и спрятанная
 * подпись не показалась бы никогда — там она видна всегда. Так же она видна
 * при фокусе с клавиатуры и у раздела без фото (иначе плитка — пятно с иконкой).
 */
function PhotoTile({ node, tone }: { node: CategoryNode; tone: string }) {
  const hasPhoto = Boolean(node.imageUrl);
  return (
    <Link
      href={`/catalog?category=${node.slug}`}
      className={`group relative block aspect-square overflow-hidden rounded-2xl ${tone} transition-shadow duration-300 hover:shadow-lg focus-visible:shadow-lg`}
    >
      {hasPhoto ? (
        <Image
          src={node.imageUrl!}
          alt=""
          fill
          // 2 колонки на телефоне, 4 на широком экране (контейнер max-w-6xl).
          sizes="(min-width: 1024px) 270px, 50vw"
          className="object-cover transition-transform duration-500 group-hover:scale-[1.04] motion-reduce:transition-none"
        />
      ) : (
        <span className="flex size-full items-center justify-center pb-12">
          <Shirt className="size-10 text-primary/50" aria-hidden />
        </span>
      )}

      <div
        className={cn(
          // Высота плашки фиксирована — по ней выровнен кружок со стрелкой.
          "absolute inset-x-0 bottom-0 flex h-16 items-center bg-card/95 py-3 pr-14 pl-3 backdrop-blur-sm transition-transform duration-300 ease-out motion-reduce:transition-none sm:h-[4.75rem] sm:pr-16 sm:pl-4",
          // Прячем только там, где есть мышь; показываем при наведении/фокусе.
          hasPhoto &&
            "[@media(hover:hover)]:translate-y-full [@media(hover:hover)]:group-hover:translate-y-0 [@media(hover:hover)]:group-focus-visible:translate-y-0",
        )}
      >
        <span className="min-w-0">
          <span className="block font-heading text-sm font-bold sm:text-base">
            {node.name}
          </span>
          {node.children.length > 0 && (
            <span className="mt-0.5 block truncate text-xs text-muted-foreground">
              {node.children.map((c) => c.name).join(" · ")}
            </span>
          )}
        </span>
      </div>

      {/* Стрелка всегда на фото — в белом кружке. Плашка выезжает ПОД неё,
          и белый кружок сливается с белым фоном: тень у кружка пропадает.
          Стоит по центру высоты плашки (h-16 / 4.75rem). */}
      <span
        aria-hidden
        className="absolute right-3 bottom-3.5 flex size-9 items-center justify-center rounded-full bg-card text-primary shadow-md transition-[box-shadow,translate] duration-300 group-hover:translate-x-0.5 group-hover:shadow-none sm:right-4 sm:bottom-5"
      >
        <ChevronRight className="size-5" />
      </span>
    </Link>
  );
}

function TextTile({ node, tone }: { node: CategoryNode; tone: string }) {
  return (
    <Link
      href={`/catalog?category=${node.slug}`}
      className={`group flex items-center justify-between gap-3 rounded-2xl ${tone} p-5 transition-transform hover:-translate-y-0.5`}
    >
      <span className="min-w-0">
        <span className="block font-heading text-base font-bold">
          {node.name}
        </span>
        {node.children.length > 0 && (
          <span className="mt-0.5 block truncate text-xs text-muted-foreground">
            {node.children.map((c) => c.name).join(" · ")}
          </span>
        )}
      </span>
      <ChevronRight
        className="size-5 shrink-0 text-primary transition-transform group-hover:translate-x-0.5"
        aria-hidden
      />
    </Link>
  );
}
