import { Heart } from "lucide-react";
import { AnnouncementRotator } from "@/components/layout/announcement-rotator";

/** Примерная ширина символа и разделителя (px) — только для расчёта повторов и скорости. */
const CHAR_PX = 7.5;
const SEPARATOR_PX = 56;
/** Одна копия ленты должна быть шире самого широкого экрана, иначе в строке появится пустота. */
const MIN_COPY_PX = 2600;
/** Скорость бега, px/с: медленно, чтобы фразу успевали прочитать на ходу. */
const SPEED_PX_PER_S = 30;

/**
 * Полоса объявлений в самом верху витрины, над шапкой. На компьютере —
 * бегущая строка (ниже), на телефоне — фразы по одной со сменой каждые
 * 5 секунд (AnnouncementRotator): на узком экране бег всегда режет фразу.
 *
 * Бегущая строка: фразы из админки на бирюзовом фоне,
 * между ними — сердечко бренда.
 *
 * Серверный компонент, без JS в браузере: бег — чистая CSS-анимация
 * (animate-marquee в globals.css). Лента состоит из двух одинаковых копий,
 * анимация сдвигает её ровно на половину — шов не виден, круг бесконечный.
 * Короткий список фраз повторяется внутри копии, чтобы на широком мониторе
 * не было дыры. Скорость считается по длине, поэтому одинакова при любом
 * числе фраз.
 *
 * На наведении строка замирает (прочитать). При «уменьшить движение» в
 * настройках системы — стоит на месте.
 */
export function AnnouncementBar({
  items,
  label,
}: {
  items: string[];
  /** Подпись области для скринридера («Объявления магазина»). */
  label: string;
}) {
  if (items.length === 0) return null;

  const copyPx =
    items.reduce((sum, text) => sum + text.length * CHAR_PX, 0) +
    items.length * SEPARATOR_PX;
  const repeats = Math.max(1, Math.ceil(MIN_COPY_PX / copyPx));
  const sequence = Array.from({ length: repeats }, () => items).flat();
  const duration = Math.round((copyPx * repeats) / SPEED_PX_PER_S);

  return (
    <section
      aria-label={label}
      className="group relative overflow-hidden bg-primary text-primary-foreground"
    >
      {/* Скринридеру — список один раз; бегущие копии от него скрыты. */}
      <ul className="sr-only">
        {items.map((text, i) => (
          <li key={i}>{text}</li>
        ))}
      </ul>

      {/* Телефон: по одной фразе. */}
      <div className="sm:hidden">
        <AnnouncementRotator items={items} />
      </div>

      {/* Компьютер: бегущая строка. */}
      <div
        aria-hidden
        className="hidden w-max animate-marquee sm:flex group-hover:[animation-play-state:paused] motion-reduce:animate-none"
        style={{ "--marquee-duration": `${duration}s` } as React.CSSProperties}
      >
        {[0, 1].map((copy) => (
          <div key={copy} className="flex shrink-0 items-center">
            {sequence.map((text, i) => (
              <span
                key={i}
                className="flex h-8 items-center text-[13px] font-semibold whitespace-nowrap"
              >
                {text}
                <Heart
                  className="mx-6 size-2.5 fill-current opacity-70"
                  aria-hidden
                />
              </span>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
