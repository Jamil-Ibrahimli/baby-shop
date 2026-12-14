"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ProductImageVM } from "@/lib/product-types";
import { ColorDot, useSelectedColor } from "./selected-color";

/**
 * Галерея товара — одна на товар, все фото подряд. К цвету фото НЕ
 * привязываются (решение владельца 2026-12-14): связка «фото ↔ цвет» путала —
 * покупатель листал до фото другого цвета и думал, что выбрал его. Цвет
 * выбирается только кружками в блоке выбора, галерея с ним не связана.
 */
export function ProductGallery({
  images,
  badges,
}: {
  images: ProductImageVM[];
  /** Бейджи «−N%» / «NEW» поверх большого фото — те же, что на карточке. */
  badges?: ReactNode;
}) {
  if (images.length === 0) {
    return (
      <div className="relative flex aspect-10/11 w-full items-center justify-center rounded-2xl bg-muted">
        <ImageIcon className="size-10 text-muted-foreground" aria-hidden />
        {badges && (
          <div className="pointer-events-none absolute z-10 flex flex-col items-start gap-1.5 top-3 left-3">
            {badges}
          </div>
        )}
      </div>
    );
  }

  return <GalleryView images={images} badges={badges} />;
}

/**
 * Плашка «Выбран: ● Розовый» поверх фото. Фото к цвету не привязаны, и на
 * экране может быть белое платье, когда выбран розовый, — плашка стоит прямо
 * там, куда смотрит покупатель.
 */
function SelectedColorChip() {
  const t = useTranslations("Product");
  const { color } = useSelectedColor();
  if (!color) return null;
  return (
    <span className="pointer-events-none absolute bottom-8 left-3 z-10 inline-flex max-w-[calc(100%-1.5rem)] items-center gap-1.5 rounded-full bg-card/95 px-3 py-1.5 text-xs font-medium text-foreground shadow-md backdrop-blur sm:bottom-4 sm:left-4 sm:text-sm">
      <ColorDot hex={color.hex} className="size-3.5 sm:size-4" />
      <span className="truncate">
        {t("pickedColor", { color: color.name })}
      </span>
    </span>
  );
}

/** Увеличение под лупой: 2.2× от точки под курсором. */
const ZOOM_CLASS =
  "object-cover object-center origin-[var(--zx,50%)_var(--zy,50%)] transition-[transform,opacity] duration-200 ease-out group-hover/zoom:scale-[2.2] motion-reduce:transition-none";

function GalleryView({
  images,
  badges,
}: {
  images: ProductImageVM[];
  badges?: ReactNode;
}) {
  const t = useTranslations("Product");
  const [active, setActive] = useState(0);
  // Крупная версия фото для лупы — после первого наведения.
  const [wantHiRes, setWantHiRes] = useState(false);
  const stripRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const main = images[Math.min(active, images.length - 1)];

  // Стрелки листают по кругу: с последнего фото — на первое.
  const step = (delta: number) =>
    setActive((i) => (i + delta + images.length) % images.length);

  // Подкручиваем ленту к активной миниатюре. Считаем через getBoundingClientRect
  // и двигаем сам контейнер: scrollIntoView в некоторых браузерах уводит и всю
  // страницу. Состояние тут не меняется — правило про setState в эффекте не нарушено.
  useEffect(() => {
    const strip = stripRef.current;
    const thumb = strip?.children[active] as HTMLElement | undefined;
    if (!strip || !thumb) return;

    const stripBox = strip.getBoundingClientRect();
    const thumbBox = thumb.getBoundingClientRect();
    strip.scrollTo({
      top:
        strip.scrollTop +
        (thumbBox.top - stripBox.top) -
        (stripBox.height - thumbBox.height) / 2,
      left:
        strip.scrollLeft +
        (thumbBox.left - stripBox.left) -
        (stripBox.width - thumbBox.width) / 2,
      behavior: "smooth",
    });
  }, [active]);

  // Свайп листает нативно (scroll-snap); номер текущего фото узнаём по
  // положению прокрутки — для точек и для большой картинки десктопа.
  function onTrackScroll() {
    const track = trackRef.current;
    if (!track || track.clientWidth === 0) return;
    const i = Math.round(track.scrollLeft / track.clientWidth);
    if (i !== active) setActive(i);
  }

  // Телефон: фото во всю ширину экрана, листается пальцем, снизу точки.
  // Миниатюры и стрелки там не нужны — свайп привычнее и не тратит место.
  const mobile = (
    <div className="relative -mx-4 sm:hidden">
      <div
        ref={trackRef}
        onScroll={onTrackScroll}
        className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {images.map((img, i) => (
          <div
            key={img.url}
            className="relative aspect-10/11 w-full shrink-0 snap-center bg-card"
          >
            <Image
              src={img.url}
              alt={img.alt}
              fill
              // Тот же sizes, что у большого фото десктопа: на телефоне оба
              // дают 100vw, значит один и тот же файл — второй раз не качается.
              sizes="(min-width: 1024px) 40vw, 100vw"
              className="object-cover object-center"
              priority={i === 0}
            />
          </div>
        ))}
      </div>
      {badges && (
        <div className="pointer-events-none absolute z-10 flex flex-col items-start gap-1.5 top-3 left-4">
          {badges}
        </div>
      )}
      <SelectedColorChip />
      {images.length > 1 &&
        (images.length <= 8 ? (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center gap-1.5"
          >
            {images.map((img, i) => (
              <span
                key={img.url}
                className={cn(
                  "h-1.5 rounded-full bg-white/70 shadow-sm transition-all",
                  i === active ? "w-5 bg-white" : "w-1.5",
                )}
              />
            ))}
          </div>
        ) : (
          <span
            aria-hidden
            className="absolute right-3 bottom-3 rounded-full bg-black/50 px-2.5 py-1 text-xs font-medium text-white tabular-nums"
          >
            {active + 1} / {images.length}
          </span>
        ))}
    </div>
  );

  // self-start обязателен: галерея — ячейка сетки lg:grid-cols-2 и по умолчанию
  // растягивалась по высоте соседней колонки (цена, размеры, кнопка). Тогда
  // высота рамки приходила извне, а aspect-* при заданной высоте игнорируется —
  // фото выходило «длинным», и правки пропорции ничего не меняли.
  // Высоту строки теперь задаёт само фото, поэтому столбик миниатюр можно
  // просто растянуть по ней (обычный stretch) — без подгонки числом.
  return (
    <>
      {mobile}
      <div className="relative hidden flex-col gap-3 self-start sm:block">
        {/* Бейджи — вне overflow-hidden фото: бирка качается и может выглянуть
            за рамку. Отступ слева = ширина столбика миниатюр (ml-22) + поле. */}
        {badges && (
          <div className="pointer-events-none absolute z-10 flex flex-col items-start gap-1.5 top-4 left-[calc(5.5rem+1rem)]">
            {badges}
          </div>
        )}
        {/* Рамка 10:11 — чуть выше квадрата. Размер задан пропорцией, поэтому фото
          на него не влияет: любой снимок садится в одну и ту же рамку.
          object-cover + object-center: заполняет до скруглённых углов, а обрезка
          делится поровну между верхом и низом.
          На десктопе отступ слева — место под столбик миниатюр. */}
        <div className="relative aspect-10/11 w-full overflow-hidden rounded-2xl border border-border bg-card sm:ml-22 sm:w-auto">
          {/* Лупа: наведение мышью увеличивает фото, и увеличенная точка
              следует за курсором (transform-origin = позиция курсора, пишем
              прямо в CSS-переменные — без состояния и перерисовок). hover в
              Tailwind 4 срабатывает только на устройствах с мышью, поэтому на
              планшете с пальцем лупы нет. Стрелки лежат ПОВЕРХ этого слоя:
              наведение на них лупу выключает. */}
          <div
            className="group/zoom absolute inset-0 cursor-zoom-in"
            onMouseEnter={() => setWantHiRes(true)}
            onMouseMove={(e) => {
              const box = e.currentTarget.getBoundingClientRect();
              const x = ((e.clientX - box.left) / box.width) * 100;
              const y = ((e.clientY - box.top) / box.height) * 100;
              e.currentTarget.style.setProperty("--zx", `${x}%`);
              e.currentTarget.style.setProperty("--zy", `${y}%`);
            }}
          >
            <Image
              src={main.url}
              alt={main.alt}
              fill
              sizes="(min-width: 1024px) 40vw, 100vw"
              className={ZOOM_CLASS}
              priority
            />
            {/* Чёткая копия для лупы: обычное фото рассчитано на ширину
                колонки и при увеличении мылится. Грузим крупную версию только
                после первого наведения — кто не наводил, лишнего не качает. */}
            {wantHiRes && (
              <Image
                src={main.url}
                alt=""
                aria-hidden
                fill
                sizes="1600px"
                className={cn(
                  ZOOM_CLASS,
                  "opacity-0 group-hover/zoom:opacity-100",
                )}
              />
            )}
          </div>
          <SelectedColorChip />

          {/* Стрелки прямо на фото. Полупрозрачная подложка, чтобы читались
            и на светлом, и на тёмном снимке. */}
          {images.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => step(-1)}
                aria-label={t("photoPrev")}
                className="absolute top-1/2 left-2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-card/85 text-foreground shadow-md transition-colors hover:bg-card"
              >
                <ChevronLeft className="size-5" aria-hidden />
              </button>
              <button
                type="button"
                onClick={() => step(1)}
                aria-label={t("photoNext")}
                className="absolute top-1/2 right-2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-card/85 text-foreground shadow-md transition-colors hover:bg-card"
              >
                <ChevronRight className="size-5" aria-hidden />
              </button>
            </>
          )}
        </div>

        {/* Миниатюры: на телефоне лентой под фото, на десктопе столбиком слева.
          Столбик позиционирован абсолютно (inset-y-0), поэтому его высота РАВНА
          высоте фото при любом числе снимков — лишние прокручиваются. Если бы он
          стоял в потоке, десять миниатюр растянули бы строку и фото снова
          вытянулось бы по ним.
          Полосу прокрутки скрываем — прокрутка колесом и свайпом остаётся. */}
        {images.length > 1 && (
          <div
            ref={stripRef}
            className="flex scroll-smooth gap-2 overflow-x-auto pb-1 [scrollbar-width:none] sm:absolute sm:inset-y-0 sm:left-0 sm:w-18 sm:flex-col sm:overflow-x-visible sm:overflow-y-auto sm:pb-0 [&::-webkit-scrollbar]:hidden"
          >
            {images.map((img, i) => (
              <button
                key={img.url}
                type="button"
                onClick={() => setActive(i)}
                aria-label={img.alt}
                aria-current={i === active}
                className={cn(
                  "relative aspect-square w-16 shrink-0 overflow-hidden rounded-lg border-2 transition-colors sm:w-full",
                  i === active
                    ? "border-primary"
                    : "border-transparent hover:border-border",
                )}
              >
                <Image
                  src={img.url}
                  alt=""
                  fill
                  sizes="72px"
                  className="object-cover object-center"
                />
              </button>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
