"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** Сколько держится одна фраза на телефоне. */
const ROTATE_MS = 5000;

/**
 * Телефонный вариант полосы объявлений: фразы не бегут, а по одной плавно
 * сменяют друг друга по центру. На узком экране бегущая строка всегда
 * обрезана с обеих сторон, а здесь фраза видна целиком.
 *
 * Смена — как поворот призмы: старая фраза уходит вверх, заваливаясь назад,
 * новая выходит снизу. Все фразы лежат друг на друге, у каждой одно из трёх
 * мест: «на виду», «ушла» (вверху) и «ждёт» (внизу). Анимируются только
 * текущая и ушедшая; ждущие встают вниз без перехода, иначе ушедшая фраза
 * пролетала бы сверху вниз через полосу. При «уменьшить движение» — без анимации.
 */
export function AnnouncementRotator({ items }: { items: string[] }) {
  // Ушедшей фразе нужен хотя бы один ход, чтобы встать вниз в «ожидание».
  // При двух фразах этого хода нет — она вернулась бы сверху, — поэтому
  // удваиваем список: a, b, a, b.
  const slots = items.length === 2 ? [...items, ...items] : items;
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (items.length < 2) return;
    const timer = window.setInterval(
      () => setIndex((i) => (i + 1) % slots.length),
      ROTATE_MS,
    );
    return () => window.clearInterval(timer);
  }, [items.length, slots.length]);

  return (
    <div
      aria-hidden
      className="relative h-8 overflow-hidden perspective-[300px]"
    >
      {slots.map((text, i) => {
        const prev = (index - 1 + slots.length) % slots.length;
        const state = i === index ? "shown" : i === prev ? "gone" : "waiting";
        return (
          <span
            key={i}
            className={cn(
              "absolute inset-0 flex items-center justify-center px-4 text-center text-[13px] font-semibold backface-hidden motion-reduce:transition-none",
              state !== "waiting" &&
                "transition-[opacity,translate,transform] duration-700 ease-in-out",
              state === "shown" && "translate-y-0 rotate-x-0 opacity-100",
              state === "gone" &&
                "origin-bottom -translate-y-full rotate-x-90 opacity-0",
              state === "waiting" &&
                "origin-top translate-y-full -rotate-x-90 opacity-0",
            )}
          >
            <span className="truncate">{text}</span>
          </span>
        );
      })}
    </div>
  );
}
