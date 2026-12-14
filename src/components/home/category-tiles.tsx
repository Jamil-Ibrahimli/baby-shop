import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { ChevronRight, Shirt } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { getCategoryTree } from "@/lib/catalog";
import type { CategoryNode } from "@/lib/catalog-shared";
import type { Locale } from "@/i18n/routing";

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
            <PhotoTile key={node.slug} node={node} tone={TONES[i % TONES.length]} />
          ))}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {tree.map((node, i) => (
            <TextTile key={node.slug} node={node} tone={TONES[i % TONES.length]} />
          ))}
        </div>
      )}
    </section>
  );
}

function PhotoTile({ node, tone }: { node: CategoryNode; tone: string }) {
  return (
    <Link
      href={`/catalog?category=${node.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl bg-card shadow-sm ring-1 ring-border transition-[translate,box-shadow] hover:-translate-y-0.5 hover:shadow-md"
    >
      <div className={`relative aspect-[4/3] overflow-hidden ${tone}`}>
        {node.imageUrl ? (
          <Image
            src={node.imageUrl}
            alt=""
            fill
            // 2 колонки на телефоне, 4 на широком экране (контейнер max-w-6xl).
            sizes="(min-width: 1024px) 270px, 50vw"
            className="object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none"
          />
        ) : (
          <span className="flex size-full items-center justify-center">
            <Shirt className="size-10 text-primary/50" aria-hidden />
          </span>
        )}
      </div>
      <div className="flex items-center justify-between gap-2 p-3 sm:p-4">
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
        <ChevronRight
          className="size-5 shrink-0 text-primary transition-transform group-hover:translate-x-0.5"
          aria-hidden
        />
      </div>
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
