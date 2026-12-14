"use client";

import { useId, useMemo, useState, useTransition } from "react";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Minus, Phone, Plus, Truck, Wallet } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { formatPrice } from "@/lib/format";
import { Link, useRouter } from "@/i18n/navigation";
import { addToCart } from "@/lib/cart-actions";
import type { ProductVariantVM } from "@/lib/product-types";
import type { Locale } from "@/i18n/routing";
import { ColorDot, useSelectedColor } from "./selected-color";

type Props = {
  variants: ProductVariantVM[];
  priceFromMinor: number;
  locale: Locale;
  /** Сколько единиц каждого варианта уже в корзине (обновляется router.refresh()). */
  inCart: Record<string, number>;
  /** Слот для таблицы размеров (серверный компонент, передаётся со страницы). */
  sizeGuideSlot?: ReactNode;
};

export function ProductVariantSelector({
  variants,
  priceFromMinor,
  locale,
  inCart,
  sizeGuideSlot,
}: Props) {
  const t = useTranslations("Product");
  const router = useRouter();
  const toast = useToast();
  const [isPending, startTransition] = useTransition();
  const sizeBlockId = useId();

  const sizes = useMemo(() => {
    const seen = new Map<string, { code: string; label: string }>();
    for (const v of variants) {
      if (!seen.has(v.sizeCode))
        seen.set(v.sizeCode, { code: v.sizeCode, label: v.sizeLabel });
    }
    return [...seen.values()];
  }, [variants]);

  const colors = useMemo(() => {
    const seen = new Map<string, { color: string; hex: string | null }>();
    for (const v of variants) {
      if (!seen.has(v.color))
        seen.set(v.color, { color: v.color, hex: v.colorHex });
    }
    return [...seen.values()];
  }, [variants]);

  // Выбирать не из чего — выбираем сами: единственный размер, если он в
  // наличии. Единственный цвет выбирает страница (начальное значение
  // SelectedColorProvider) — его видит и галерея.
  const [size, setSize] = useState<string | null>(() =>
    sizes.length === 1 &&
    variants.some((v) => v.sizeCode === sizes[0].code && v.available)
      ? sizes[0].code
      : null,
  );
  // Цвет хранится в общем контексте: галерея рисует по нему плашку
  // «Выбран: ● Розовый» поверх фото.
  const { color: picked, setColor: setPicked } = useSelectedColor();
  const color = picked?.name ?? null;
  const setColor = (c: string | null) =>
    setPicked(
      c === null
        ? null
        : { name: c, hex: colors.find((x) => x.color === c)?.hex ?? null },
    );
  const [qty, setQty] = useState(1);

  const find = (s: string | null, c: string | null) =>
    variants.find((v) => v.sizeCode === s && v.color === c) ?? null;

  const sizeAvailable = (s: string) =>
    variants.some((v) => v.sizeCode === s && v.available);
  const colorEnabled = (c: string) =>
    size
      ? !!find(size, c)?.available
      : variants.some((v) => v.color === c && v.available);

  const selected = find(size, color);

  // Остаток считаем по конкретному варианту (размер+цвет) за вычетом того,
  // что покупатель уже положил в корзину. Склад не резервируется — это только
  // подсказка интерфейса, финальная проверка всё равно на сервере.
  const alreadyInCart = selected ? (inCart[selected.id] ?? 0) : 0;
  const addable = selected ? Math.max(0, selected.stock - alreadyInCart) : 0;
  const soldOut = !!selected && !selected.available;
  const atMax = !!selected && !soldOut && addable === 0;
  const canBuy = !!selected && !soldOut && !atMax;
  // Количество ограничиваем «на лету», без синхронизации состояния в эффекте.
  const effectiveQty = Math.min(qty, Math.max(1, addable));

  function selectSize(s: string) {
    setSize(s);
    setQty(1);
    if (color && !find(s, color)?.available) {
      setColor(null);
    }
  }

  function selectColor(c: string) {
    setColor(c);
    setQty(1);
  }

  function changeQty(delta: number) {
    if (!selected) return;
    setQty((q) => Math.min(Math.max(1, q + delta), addable));
  }

  const cartLink = (
    <Link
      href="/cart"
      className="text-sm font-medium underline underline-offset-4"
    >
      {t("goToCart")}
    </Link>
  );

  function handleAdd() {
    // На телефоне кнопка живёт в нижней панели, а выбор размера может быть
    // далеко вверху. Поэтому до выбора кнопка не мёртвая: она возвращает к
    // размерам — иначе непонятно, почему ничего не происходит.
    if (!selected) {
      document
        .getElementById(sizeBlockId)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    startTransition(async () => {
      const res = await addToCart(selected.id, effectiveQty);

      if (!res.ok) {
        // Молчаливых отказов быть не должно — на каждый случай своё сообщение.
        toast.add({
          type: "info",
          title:
            res.reason === "already_max"
              ? t("Toast.maxInCartTitle")
              : t("Toast.unavailableTitle"),
          description:
            res.reason === "already_max"
              ? t("Toast.maxInCartText")
              : t("Toast.unavailableText"),
          data: res.reason === "already_max" ? { action: cartLink } : undefined,
        });
        router.refresh(); // подтянуть свежий остаток/корзину
        return;
      }

      toast.add({
        title: t("Toast.addedTitle"),
        // remaining === 0 → взяли последнюю доступную единицу.
        description: res.remaining === 0 ? t("Toast.addedLastText") : undefined,
        // Что именно добавилось — с кружком цвета: ошибку видно сразу, а не
        // когда приедет заказ.
        data: {
          detail: (
            <span className="flex items-center gap-1.5 text-sm">
              <ColorDot hex={selected.colorHex} />
              {selected.color} · {selected.sizeLabel}
              {effectiveQty > 1 ? ` × ${effectiveQty}` : ""}
            </span>
          ),
          action: cartLink,
        },
      });
      router.refresh(); // счётчик в шапке + состояние кнопки
    });
  }

  const priceLabel = selected
    ? formatPrice(selected.priceMinor, locale)
    : t("priceFrom", { price: formatPrice(priceFromMinor, locale) });
  // До выбора скидку показываем у варианта, по которому считается «от»
  // (самая низкая цена), а при равных ценах — у того, где скидка больше.
  // То же правило, что у карточки в каталоге: иначе там «−22%», а здесь
  // скидка пропадала до выбора размера.
  const fromVariant = selected
    ? null
    : variants
        .filter((v) => v.priceMinor === priceFromMinor)
        .reduce<ProductVariantVM | null>(
          (best, v) =>
            (v.discountPercent ?? 0) > (best?.discountPercent ?? 0) ? v : best,
          null,
        );
  const priceSource = selected ?? fromVariant;
  const oldPriceLabel =
    priceSource && priceSource.compareAtMinor !== null
      ? formatPrice(priceSource.compareAtMinor, locale)
      : null;
  const percent = priceSource?.discountPercent ?? null;

  // Подпись кнопки объясняет, почему она неактивна.
  // Просим ровно то, чего не хватает: цвет мог выбраться сам (он один).
  const missingKey =
    size && !color
      ? "chooseColorOnly"
      : color && !size
        ? "chooseSizeOnly"
        : null;
  let buttonLabel = missingKey ? t(missingKey) : t("selectVariantFirst");
  if (selected) {
    if (soldOut) buttonLabel = t("outOfStock");
    else if (atMax) buttonLabel = t("maxInCart");
    else buttonLabel = t("addToCart");
  }

  let stockNode: ReactNode = (
    <span className="text-muted-foreground">
      {missingKey ? t(missingKey) : t("chooseVariant")}
    </span>
  );
  if (selected) {
    if (!selected.available) {
      stockNode = <span className="text-destructive">{t("outOfStock")}</span>;
    } else if (selected.stock <= 3) {
      stockNode = (
        <span className="text-foreground">
          {t("lowStock", { count: selected.stock })}
        </span>
      );
    } else {
      stockNode = <span className="text-foreground">{t("inStock")}</span>;
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span
          className={cn(
            "text-2xl font-semibold",
            // Цена со скидкой красная — как на карточке в каталоге.
            percent !== null && "text-red-600 dark:text-red-400",
          )}
        >
          {priceLabel}
        </span>
        {oldPriceLabel && (
          <span className="text-base text-muted-foreground line-through">
            {oldPriceLabel}
          </span>
        )}
        {percent !== null && (
          <span className="rounded-md bg-red-500 px-2 py-0.5 text-sm font-bold text-white">
            −{percent}%
          </span>
        )}
      </div>

      {/* Размер */}
      <div
        id={sizeBlockId}
        className="scroll-mt-[calc(var(--header-h,3.5rem)+2.5rem)]"
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-sm font-medium">{t("selectSize")}</span>
          {sizeGuideSlot}
        </div>
        <div className="flex flex-wrap gap-2">
          {sizes.map((s) => {
            const disabled = !sizeAvailable(s.code);
            const isActive = size === s.code;
            return (
              <button
                key={s.code}
                type="button"
                disabled={disabled}
                aria-pressed={isActive}
                onClick={() => selectSize(s.code)}
                className={cn(
                  "rounded-full border px-3.5 py-2 text-sm transition-colors sm:px-3 sm:py-1.5",
                  isActive
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border hover:border-foreground",
                  disabled &&
                    "cursor-not-allowed border-dashed text-muted-foreground/50 line-through hover:border-dashed",
                )}
              >
                {s.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Цвет — кружками-оттенками. Фото к цвету не привязаны (решение
          2026-12-14), поэтому выбор цвета живёт только здесь и с галереей не
          связан. Название выбранного цвета — в подписи над кружками. */}
      <div>
        <div className="mb-2 text-sm font-medium">
          {t("selectColor")}
          {color && (
            <span className="ml-1 font-normal text-muted-foreground">
              {color}
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-2.5">
          {colors.map((c) => {
            const enabled = colorEnabled(c.color);
            const isActive = color === c.color;
            return (
              <button
                key={c.color}
                type="button"
                disabled={!enabled}
                aria-pressed={isActive}
                aria-label={c.color}
                title={c.color}
                onClick={() => selectColor(c.color)}
                className={cn(
                  // Внешнее кольцо — признак выбора, отступ между кольцом и
                  // кружком нужен, чтобы светлый цвет не сливался с рамкой.
                  "relative flex size-11 items-center justify-center rounded-full border-2 transition-colors sm:size-10",
                  isActive
                    ? "border-primary"
                    : "border-transparent hover:border-border",
                  !enabled && "cursor-not-allowed opacity-40",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "size-8 rounded-full border border-black/10 dark:border-white/20 sm:size-7",
                    // Нет HEX — нейтральный кружок с пунктиром: цвет не задан.
                    !c.hex &&
                      "border-dashed border-muted-foreground/50 bg-muted",
                  )}
                  style={c.hex ? { backgroundColor: c.hex } : undefined}
                />
                {/* Нет в выбранном размере — кружок перечёркнут. */}
                {!enabled && (
                  <span
                    aria-hidden
                    className="absolute h-0.5 w-9 rotate-45 rounded-full bg-muted-foreground/70"
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-1 text-sm">
        {/* Последняя проверка перед покупкой: что именно уйдёт в корзину. */}
        {selected && (
          <span className="flex items-center gap-1.5 font-medium">
            <ColorDot hex={selected.colorHex} className="size-4" />
            {t("selection", {
              color: selected.color,
              size: selected.sizeLabel,
            })}
          </span>
        )}
        {stockNode}
      </div>

      {/* Количество + В корзину. На десктопе — одна строка. На телефоне
          кнопка с ценой уезжает в ЛИПКУЮ панель над нижней навигацией (тот же
          элемент, просто fixed до sm) — купить можно из любого места страницы,
          не возвращаясь к началу. Степпер количества остаётся в потоке. */}
      <div className="flex items-center gap-4">
        <div
          className="inline-flex items-center rounded-full border border-border"
          role="group"
          aria-label={t("quantity")}
        >
          <button
            type="button"
            onClick={() => changeQty(-1)}
            disabled={!canBuy || effectiveQty <= 1}
            aria-label="-"
            className="flex size-10 items-center justify-center rounded-full disabled:opacity-40 sm:size-9"
          >
            <Minus className="size-4" />
          </button>
          <span className="min-w-8 text-center text-sm tabular-nums">
            {effectiveQty}
          </span>
          <button
            type="button"
            onClick={() => changeQty(1)}
            disabled={!canBuy || effectiveQty >= addable}
            aria-label="+"
            className="flex size-10 items-center justify-center rounded-full disabled:opacity-40 sm:size-9"
          >
            <Plus className="size-4" />
          </button>
        </div>

        <div
          data-buy-bar
          className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 flex items-center gap-3 border-t border-border/60 bg-card/95 px-4 py-2.5 backdrop-blur sm:static sm:z-auto sm:flex-1 sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none"
        >
          {/* Цена в панели — только на телефоне: на десктопе она и так видна выше. */}
          <div className="flex min-w-0 flex-col leading-tight sm:hidden">
            <span
              className={cn(
                "text-lg font-bold whitespace-nowrap",
                percent !== null && "text-red-600 dark:text-red-400",
              )}
            >
              {priceLabel}
            </span>
            {/* Выбран вариант — вместо старой цены напоминаем цвет и размер:
                кнопка внизу экрана, а выбор мог остаться далеко вверху. */}
            {selected ? (
              <span className="flex max-w-[9.5rem] items-center gap-1 text-xs text-muted-foreground">
                <ColorDot hex={selected.colorHex} className="size-3" />
                <span className="truncate">
                  {selected.color} · {selected.sizeLabel}
                </span>
              </span>
            ) : (
              oldPriceLabel && (
                <span className="text-xs whitespace-nowrap text-muted-foreground line-through">
                  {oldPriceLabel}
                </span>
              )
            )}
          </div>
          <Button
            size="lg"
            className="h-11 flex-1 rounded-full sm:h-10 sm:flex-none"
            // До выбора варианта кнопка активна — она ведёт к размерам (см. handleAdd).
            disabled={(!!selected && !canBuy) || isPending}
            onClick={handleAdd}
          >
            {buttonLabel}
          </Button>
        </div>
      </div>

      {/* Условия — прямо под кнопкой: именно здесь покупатель сомневается.
          Только то, что магазин действительно обещает. */}
      <ul className="grid gap-3 rounded-2xl bg-surface p-4 text-sm">
        {[
          {
            icon: Truck,
            title: t("Perks.delivery.title"),
            text: t("Perks.delivery.text"),
          },
          {
            icon: Wallet,
            title: t("Perks.payment.title"),
            text: t("Perks.payment.text"),
          },
          {
            icon: Phone,
            title: t("Perks.call.title"),
            text: t("Perks.call.text"),
          },
        ].map((it) => (
          <li key={it.title} className="flex items-start gap-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
              <it.icon className="size-4" aria-hidden />
            </span>
            <span className="min-w-0 leading-snug">
              <span className="block font-medium">{it.title}</span>
              <span className="block text-muted-foreground">{it.text}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
