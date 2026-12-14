"use client";

import { createContext, useContext, useState } from "react";
import type { ReactNode } from "react";

/** Выбранный цвет товара: название (как в варианте) и HEX для кружка. */
export type SelectedColor = { name: string; hex: string | null };

type Value = {
  color: SelectedColor | null;
  setColor: (c: SelectedColor | null) => void;
};

const SelectedColorContext = createContext<Value | null>(null);

/**
 * Общий выбранный цвет для блока выбора и галереи. Фото к цвету не
 * привязаны, поэтому галерея цвет не меняет — она только ПОКАЗЫВАЕТ на фото
 * плашку «Выбран: ● Розовый», чтобы белое платье на экране не приняли за
 * выбор. Начальное значение приходит со страницы (единственный цвет
 * выбирается сам) — без синхронизации эффектом.
 */
export function SelectedColorProvider({
  initial,
  children,
}: {
  initial: SelectedColor | null;
  children: ReactNode;
}) {
  const [color, setColor] = useState<SelectedColor | null>(initial);
  return (
    <SelectedColorContext.Provider value={{ color, setColor }}>
      {children}
    </SelectedColorContext.Provider>
  );
}

export function useSelectedColor(): Value {
  const ctx = useContext(SelectedColorContext);
  // Вне провайдера (не должно случаться) — тихий запасной вариант.
  return ctx ?? { color: null, setColor: () => {} };
}

/** Кружок цвета: HEX, а если его нет — пунктирный серый. */
export function ColorDot({
  hex,
  className,
}: {
  hex: string | null;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={[
        "inline-block shrink-0 rounded-full border",
        hex
          ? "border-black/10 dark:border-white/20"
          : "border-dashed border-muted-foreground/50 bg-muted",
        className ?? "size-3.5",
      ].join(" ")}
      style={hex ? { backgroundColor: hex } : undefined}
    />
  );
}
