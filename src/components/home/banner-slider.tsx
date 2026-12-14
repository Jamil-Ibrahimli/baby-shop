"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import type { BannerVM } from "@/lib/banner-types";

const AUTOPLAY_MS = 6000;

/**
 * Слайдер баннеров на главной. Прокрутка — нативная, через scroll-snap:
 * свайп на телефоне работает сам, без библиотек карусели. Точки и стрелки
 * просто скроллят контейнер к нужному слайду.
 */
export function BannerSlider({ banners }: { banners: BannerVM[] }) {
  const t = useTranslations("Home");
  const trackRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const count = banners.length;

  function scrollTo(next: number) {
    const track = trackRef.current;
    if (!track) return;
    const target = ((next % count) + count) % count; // по кругу
    track.scrollTo({ left: track.clientWidth * target, behavior: "smooth" });
  }

  // Автопрокрутка. Останавливается на наведении/фокусе и при одном баннере.
  useEffect(() => {
    if (count < 2 || paused) return;
    const timer = window.setInterval(() => {
      const track = trackRef.current;
      if (!track) return;
      const current = Math.round(track.scrollLeft / track.clientWidth);
      track.scrollTo({
        left: track.clientWidth * (((current + 1) % count + count) % count),
        behavior: "smooth",
      });
    }, AUTOPLAY_MS);
    return () => window.clearInterval(timer);
  }, [count, paused]);

  // Точку-индикатор считаем из фактической прокрутки — работает и при свайпе.
  function handleScroll() {
    const track = trackRef.current;
    if (!track) return;
    setIndex(Math.round(track.scrollLeft / track.clientWidth));
  }

  return (
    <section
      className="relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      aria-roledescription="carousel"
      aria-label={t("bannersLabel")}
    >
      <div
        ref={trackRef}
        onScroll={handleScroll}
        className="flex snap-x snap-mandatory overflow-x-auto scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {banners.map((b, i) => (
          <BannerSlide key={b.id} banner={b} index={i} priority={i === 0} />
        ))}
      </div>

      {count > 1 && (
        <>
          {/* Стрелки — только на десктопе: на телефоне есть свайп. */}
          <button
            type="button"
            onClick={() => scrollTo(index - 1)}
            aria-label={t("bannerPrev")}
            className="absolute top-[calc(50%-1.25rem)] left-4 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full bg-card/90 text-foreground shadow-md transition-colors hover:bg-card sm:flex"
          >
            <ChevronLeft className="size-5" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => scrollTo(index + 1)}
            aria-label={t("bannerNext")}
            className="absolute top-[calc(50%-1.25rem)] right-4 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full bg-card/90 text-foreground shadow-md transition-colors hover:bg-card sm:flex"
          >
            <ChevronRight className="size-5" aria-hidden />
          </button>

          {/* Точки — ПОД баннером, а не на фото: на картинке белые точки
              терялись, а под ним они в цветах бренда и всегда видны. */}
          <div className="mt-3 flex items-center justify-center gap-2">
            {banners.map((b, i) => (
              <button
                key={b.id}
                type="button"
                onClick={() => scrollTo(i)}
                aria-label={t("bannerGoTo", { number: i + 1 })}
                aria-current={i === index ? "true" : undefined}
                className={cn(
                  "h-2 rounded-full transition-all",
                  i === index
                    ? "w-6 bg-primary"
                    : "w-2 bg-border hover:bg-muted-foreground/40",
                )}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function BannerSlide({
  banner,
  index,
  priority,
}: {
  banner: BannerVM;
  index: number;
  priority: boolean;
}) {
  const hasText = !!(banner.title || banner.subtitle || banner.cta);

  const image = (
    <Image
      src={banner.imageUrl}
      alt={banner.title ?? ""}
      fill
      sizes={
        hasText
          ? "(min-width: 640px) 60vw, 100vw"
          : "100vw"
      }
      className="object-cover"
      priority={priority}
    />
  );

  // Без текста — баннер-картинка как есть (владелец мог нарисовать надписи
  // прямо на ней). Высота прежняя.
  const content = !hasText ? (
    <div className="relative aspect-[25/12] w-full overflow-hidden bg-muted sm:aspect-[25/7]">
      {image}
    </div>
  ) : (
    // С текстом — РАЗДЕЛЁННЫЙ баннер: текст на мягкой плашке бренда РЯДОМ с
    // фото, а не поверх него. Раньше белые буквы лежали на пёстром снимке и
    // читались только на удачной картинке; на телефоне надписи закрывали фото
    // целиком. Телефон: фото сверху, плашка под ним. Широкий экран: плашка
    // сбоку (~40%), сторону выбирает админ полем «положение текста».
    <div
      className={cn(
        // Фото в разметке первым (на телефоне оно сверху), поэтому на широком
        // экране плашку «слева» ставит row-reverse, а «справа» — обычный row.
        "flex h-full flex-col sm:min-h-[20rem] lg:min-h-[24rem]",
        banner.textPosition === "right" ? "sm:flex-row" : "sm:flex-row-reverse",
      )}
    >
      <div className="relative aspect-[16/9] w-full shrink-0 overflow-hidden bg-muted sm:aspect-auto sm:w-3/5">
        {image}
      </div>
      <div
        className={cn(
          // Плашки чередуют два мягких цвета бренда — как плитки категорий.
          "flex flex-1 flex-col justify-center gap-2 p-5 sm:gap-3 sm:p-8 lg:p-10",
          // Баннер во всю ширину, но текст у внешнего края стоит на линии
          // контента страницы (контейнер max-w-6xl = 72rem + отступ 1.5rem),
          // а не прилипает к краю широкого монитора.
          banner.textPosition === "left" &&
            "sm:pl-[max(2rem,calc((100vw-72rem)/2+1.5rem))]",
          banner.textPosition === "right" &&
            "sm:pr-[max(2rem,calc((100vw-72rem)/2+1.5rem))]",
          index % 2 === 0 ? "bg-primary-soft" : "bg-secondary-light",
          banner.textPosition === "center" && "sm:items-center sm:text-center",
        )}
      >
        {banner.title && (
          <h2 className="font-heading text-xl leading-tight font-extrabold text-balance text-foreground sm:text-3xl lg:text-4xl">
            {banner.title}
          </h2>
        )}
        {banner.subtitle && (
          <p className="text-sm text-pretty text-muted-foreground sm:text-base">
            {banner.subtitle}
          </p>
        )}
        {banner.cta && banner.href && (
          <span className="mt-2 inline-flex w-fit items-center gap-1.5 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-colors group-hover:bg-primary/90">
            {banner.cta}
            <ChevronRight
              className="size-4 transition-transform group-hover:translate-x-0.5"
              aria-hidden
            />
          </span>
        )}
      </div>
    </div>
  );

  // Слайд целиком — ссылка, если она задана. Иначе просто картинка.
  return (
    <div className="w-full shrink-0 grow-0 basis-full snap-center">
      {banner.href ? (
        <Link
          href={banner.href}
          className="group block h-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        >
          {content}
        </Link>
      ) : (
        content
      )}
    </div>
  );
}
