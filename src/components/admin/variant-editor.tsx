"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown, ChevronRight, Plus, Trash2 } from "lucide-react";
import {
  CONTROL_CLASS,
  ColorField,
  SelectField,
  TextField,
} from "./form-fields";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { colorKey } from "@/lib/color";
import { SIZE_CODES, SIZE_TABLE, type SizeCode } from "@/lib/constants";
import { findComboConflicts, findSkuConflicts } from "@/lib/variant-dupes";
import { discountPercent, parseMajorToMinor } from "@/lib/discount";
import { brand } from "@/config/brand";
import { type VariantItem, newKey } from "./product-form-types";
import {
  VariantDuplicateDialog,
  type DuplicateValues,
} from "./variant-duplicate-dialog";
import { VariantColorDialog, type NewVariant } from "./variant-color-dialog";

const rowId = (key: string) => `variant-row-${key}`;

// Сколько держится подсветка строки, к которой перешли (новый вариант или
// совпадение по ссылке «показать»): достаточно, чтобы глаз её нашёл.
const HIGHLIGHT_MS = 1600;
// Окна закрываются с анимацией и возвращают фокус на свою кнопку. Прокрутку
// к новому варианту запускаем после этого, иначе возврат фокуса утащил бы
// страницу обратно.
const DIALOG_CLOSE_MS = 200;

const sizeIndex = (code: string) => SIZE_CODES.indexOf(code as SizeCode);

type Group = {
  key: string; // colorKey; "" — вариант без цвета
  name: string;
  hex: string;
  items: { v: VariantItem; i: number }[];
};

// Редактор вариантов товара. Варианты сгруппированы ПО ЦВЕТУ (так товар и
// устроен: цвет, а в нём размеры), каждый вариант — компактная строка: размер,
// артикул, цена, остаток, «активен». Цена и остаток — самые частые правки —
// меняются прямо в строке; остальные поля раскрываются по кнопке.
// Раньше каждый вариант был развёрнутой карточкой на ~10 полей, и при 20+
// вариантах нужный приходилось долго искать. Контролируемый компонент.
export function VariantEditor({
  locale,
  variants,
  onChange,
  showStockHint = false,
  strict = false,
}: {
  locale: "ru" | "az";
  variants: VariantItem[];
  onChange: (next: VariantItem[]) => void;
  showStockHint?: boolean; // только при редактировании: у товара уже есть остатки
  /** Админ уже пытался сохранить с совпадениями — подсвечиваем их как ошибку. */
  strict?: boolean;
}) {
  const t = useTranslations("Admin.Products");
  const [highlightKey, setHighlightKey] = useState<string | null>(null);
  const [openRows, setOpenRows] = useState<Set<string>>(new Set());
  // При открытии товара ВСЕ группы свёрнуты: видно только список цветов
  // со счётчиками, нужный цвет раскрывается одним кликом (просьба владельца).
  // Цвета, добавленные уже в этой правке, в набор не попадают — они раскрыты,
  // чтобы было видно, что создалось. Группа с ошибкой раскрывается сама.
  const [collapsed, setCollapsed] = useState<Set<string>>(
    () => new Set(variants.map((v) => colorKey(v.colorRu))),
  );

  // Повторы считаем на каждый рендер — состояние не дублируем. Карта
  // «повтор → с кем совпал»: ругаем только поздний вариант, первый спокоен.
  const comboConflicts = findComboConflicts(variants);
  const skuConflicts = findSkuConflicts(variants);

  const sizeLabelOf = (code: string) => {
    const row = SIZE_TABLE[code as SizeCode];
    if (!row) return code;
    return locale === "az" ? row.labelAz : row.labelRu;
  };
  const colorNameOf = (v: VariantItem) =>
    ((locale === "az" ? v.colorAz : v.colorRu).trim() || v.colorRu.trim());
  const labelOf = (v: VariantItem) => {
    const color = colorNameOf(v);
    return color ? `${sizeLabelOf(v.sizeCode)} · ${color}` : sizeLabelOf(v.sizeCode);
  };

  // Группы по цвету в порядке первого появления; внутри — порядок списка.
  const groups: Group[] = [];
  const byColor = new Map<string, Group>();
  variants.forEach((v, i) => {
    const key = colorKey(v.colorRu);
    let g = byColor.get(key);
    if (!g) {
      g = { key, name: colorNameOf(v), hex: v.colorHex, items: [] };
      byColor.set(key, g);
      groups.push(g);
    }
    g.items.push({ v, i });
  });
  // Внутри цвета — по порядку размеров (0–3 мес … 2–3 года), а не как лежат
  // в базе: так нужный размер находится взглядом. Порядок в самом списке
  // (и при сохранении) не трогаем — сортируется только показ.
  for (const g of groups) {
    g.items.sort((a, b) => sizeIndex(a.v.sizeCode) - sizeIndex(b.v.sizeCode));
  }

  // Довести взгляд до строки: прокрутить к ней и ненадолго подсветить.
  // Зовётся из обработчиков кликов, а не из эффекта. Новая строка появится
  // в DOM только после рендера, поэтому ищем её позже.
  function reveal(key: string, delayMs = 0) {
    setHighlightKey(key);
    window.setTimeout(
      () => setHighlightKey((cur) => (cur === key ? null : cur)),
      HIGHLIGHT_MS + delayMs,
    );
    const go = () => {
      const el = document.getElementById(rowId(key));
      if (!el) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
    };
    if (delayMs > 0) window.setTimeout(go, delayMs);
    else requestAnimationFrame(go);
  }

  // К совпадению: раскрыть свёрнутую группу и прокрутить.
  function jumpTo(key: string) {
    const target = variants.find((v) => v.key === key);
    if (target) expandGroup(colorKey(target.colorRu));
    reveal(key);
  }

  function expandGroup(groupKey: string) {
    setCollapsed((prev) => {
      if (!prev.has(groupKey)) return prev;
      const next = new Set(prev);
      next.delete(groupKey);
      return next;
    });
  }
  function toggleGroup(groupKey: string) {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(groupKey)) next.delete(groupKey);
      else next.add(groupKey);
      return next;
    });
  }
  function toggleRow(key: string) {
    setOpenRows((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  /** Чей это артикул — «3–6 мес · Белый» (для проверок в окнах) или null. */
  function skuOwner(sku: string): string | null {
    const owner = variants.find((v) => v.sku.trim() === sku);
    return owner ? labelOf(owner) : null;
  }

  // «Старую цену» этого варианта проставляем во ВСЕ остальные — по кнопке,
  // чтобы не вбивать её в каждый вариант руками. Само ничего не считается:
  // копируется ровно введённое число, дальше правится вручную.
  function applyCompareAtToAll(key: string) {
    const source = variants.find((v) => v.key === key);
    if (!source) return;
    onChange(
      variants.map((v) => ({ ...v, compareAtPrice: source.compareAtPrice })),
    );
  }
  function update(key: string, patch: Partial<VariantItem>) {
    onChange(variants.map((v) => (v.key === key ? { ...v, ...patch } : v)));
  }
  function remove(key: string) {
    onChange(variants.filter((v) => v.key !== key));
  }

  // Новый размер в существующий цвет. Размер, остаток и артикул приходят из
  // окна, цвет, цена и прочее — с исходного варианта; id не копируется (в БД
  // это новая строка). Встаёт в группу по порядку размеров, а не в конец.
  function addSize(group: Group, values: DuplicateValues) {
    const source = group.items[0].v;
    const fresh: VariantItem = { ...source, key: newKey(), ...values };
    delete fresh.id;
    delete fresh.stockLoaded; // в БД варианта ещё нет — остаток пишется как есть

    const want = sizeIndex(values.sizeCode);
    const before = group.items.filter(({ v }) => sizeIndex(v.sizeCode) < want);
    const at = before.length
      ? before[before.length - 1].i + 1
      : group.items[0].i;
    onChange([...variants.slice(0, at), fresh, ...variants.slice(at)]);
    expandGroup(group.key);
    reveal(fresh.key, DIALOG_CLOSE_MS);
  }

  // Целый цвет из окна «Добавить цвет» — в конец списка, новой группой.
  function addColor(fresh: NewVariant[]) {
    if (fresh.length === 0) return;
    const withKeys = fresh.map((v) => ({ ...v, key: newKey() }));
    onChange([...variants, ...withKeys]);
    reveal(withKeys[0].key, DIALOG_CLOSE_MS);
  }

  // Размеры, которых у этого цвета ещё нет, — для окна «+ Размер».
  const freeSizesOf = (group: Group) => {
    const used = new Set(group.items.map(({ v }) => v.sizeCode));
    return SIZE_CODES.filter((code) => !used.has(code));
  };

  return (
    <div className="flex flex-col gap-3">
      {showStockHint && (
        <p className="text-sm text-muted-foreground">{t("stockHint")}</p>
      )}

      {variants.length === 0 && (
        <p className="text-sm text-muted-foreground">{t("noVariants")}</p>
      )}

      {groups.map((group) => {
        const groupHasProblem = group.items.some(
          ({ i }) => comboConflicts.has(i) || skuConflicts.has(i),
        );
        // Группу с проблемой не прячем — иначе ошибка оказалась бы под замком.
        const isCollapsed = collapsed.has(group.key) && !groupHasProblem;
        const totalStock = group.items.reduce(
          (sum, { v }) => sum + (Number(v.stock) || 0),
          0,
        );
        const source = group.items[0].v;
        return (
          <section
            key={group.key || "__no_color"}
            className="rounded-xl border border-border bg-surface"
          >
            {/* Шапка группы: цвет, сколько размеров и штук, «+ Размер». */}
            <div className="flex items-center gap-2 p-2 pr-3">
              <button
                type="button"
                onClick={() => toggleGroup(group.key)}
                aria-expanded={!isCollapsed}
                className="flex min-w-0 flex-1 items-center gap-2 rounded-lg p-1.5 text-left hover:bg-card"
              >
                <ChevronDown
                  className={cn(
                    "size-4 shrink-0 text-muted-foreground transition-transform",
                    isCollapsed && "-rotate-90",
                  )}
                  aria-hidden
                />
                {group.hex && (
                  <span
                    className="size-5 shrink-0 rounded-full border border-black/10 dark:border-white/20"
                    style={{ backgroundColor: group.hex }}
                    aria-hidden
                  />
                )}
                {/* На телефоне счётчик уходит под название, иначе название
                    цвета сжималось до одной буквы рядом с кнопкой «+ Размер». */}
                <span className="flex min-w-0 flex-col sm:flex-row sm:items-baseline sm:gap-2">
                  <span className="font-heading font-bold break-words sm:truncate">
                    {group.name || t("noColor")}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {t("sizesCount", { count: group.items.length })} · {totalStock}{" "}
                    {t("unitsShort")}
                  </span>
                </span>
              </button>
              {group.key && (
                <VariantDuplicateDialog
                  title={t("addSizeTitle", { color: group.name })}
                  summary={labelOf(source)}
                  sourceSku={source.sku}
                  sourceSizeCode={source.sizeCode}
                  freeSizes={freeSizesOf(group)}
                  sizeLabelOf={sizeLabelOf}
                  skuOwner={skuOwner}
                  onDuplicate={(values) => addSize(group, values)}
                  triggerClassName="shrink-0 rounded-full border border-border bg-card px-3 py-1.5 font-medium text-foreground hover:border-primary/40"
                  trigger={
                    <>
                      <Plus className="size-4" aria-hidden />
                      {t("addSize")}
                    </>
                  }
                />
              )}
            </div>

            {!isCollapsed && (
              <ul className="border-t border-border">
                {group.items.map(({ v, i }) => (
                  <VariantRow
                    key={v.key}
                    v={v}
                    label={labelOf(v)}
                    sizeLabelOf={sizeLabelOf}
                    open={openRows.has(v.key)}
                    onToggle={() => toggleRow(v.key)}
                    highlighted={highlightKey === v.key}
                    comboWith={
                      comboConflicts.has(i)
                        ? variants[comboConflicts.get(i)!]
                        : undefined
                    }
                    skuWith={
                      skuConflicts.has(i)
                        ? variants[skuConflicts.get(i)!]
                        : undefined
                    }
                    labelOf={labelOf}
                    strict={strict}
                    canApplyCompareAt={variants.length > 1}
                    onJump={jumpTo}
                    onUpdate={(patch) => update(v.key, patch)}
                    onRemove={() => remove(v.key)}
                    onApplyCompareAtToAll={() => applyCompareAtToAll(v.key)}
                  />
                ))}
              </ul>
            )}
          </section>
        );
      })}

      <VariantColorDialog
        existingColorKeys={new Set(groups.map((g) => g.key).filter(Boolean))}
        skuOwner={skuOwner}
        sizeLabelOf={sizeLabelOf}
        onCreate={addColor}
      />
    </div>
  );
}

function VariantRow({
  v,
  label,
  sizeLabelOf,
  open,
  onToggle,
  highlighted,
  comboWith,
  skuWith,
  labelOf,
  strict,
  canApplyCompareAt,
  onJump,
  onUpdate,
  onRemove,
  onApplyCompareAtToAll,
}: {
  v: VariantItem;
  label: string;
  sizeLabelOf: (code: string) => string;
  open: boolean;
  onToggle: () => void;
  highlighted: boolean;
  /** С каким вариантом совпали размер и цвет (если совпали). */
  comboWith?: VariantItem;
  skuWith?: VariantItem;
  labelOf: (v: VariantItem) => string;
  strict: boolean;
  canApplyCompareAt: boolean;
  onJump: (key: string) => void;
  onUpdate: (patch: Partial<VariantItem>) => void;
  onRemove: () => void;
  onApplyCompareAtToAll: () => void;
}) {
  const t = useTranslations("Admin.Products");

  // Скидка: старая цена должна быть больше текущей, иначе это ошибка ввода.
  const priceMinor = parseMajorToMinor(v.price);
  const compareMinor = parseMajorToMinor(v.compareAtPrice);
  const compareAtInvalid =
    compareMinor !== null && priceMinor !== null && compareMinor <= priceMinor;
  const percent =
    priceMinor !== null ? discountPercent(priceMinor, compareMinor) : null;

  // Строку с ошибкой не даём свернуть: ошибка должна быть на виду.
  const hasError = !!comboWith || !!skuWith || compareAtInvalid;
  const expanded = open || hasError;
  const soft = !!comboWith && !strict;

  return (
    <li
      id={rowId(v.key)}
      className={cn(
        "scroll-mt-24 border-b border-border transition-shadow duration-500 last:border-b-0",
        comboWith
          ? soft
            ? // Мягко: это «поправь», а не «ошибка» — пока не пытались сохранить.
              "bg-amber-50 dark:bg-amber-950/30"
            : "bg-destructive/5"
          : expanded && "bg-card/60",
        highlighted && "relative z-10 rounded-lg ring-2 ring-primary ring-inset",
      )}
    >
      {/* Компактная строка: всё частое — здесь. */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2">
        <button
          type="button"
          onClick={onToggle}
          disabled={hasError}
          aria-expanded={expanded}
          aria-label={t("editVariant", { name: label })}
          className="flex min-w-0 flex-1 basis-40 items-center gap-2 rounded-md text-left disabled:cursor-default"
        >
          <ChevronRight
            className={cn(
              "size-4 shrink-0 text-muted-foreground transition-transform",
              expanded && "rotate-90",
            )}
            aria-hidden
          />
          <span className="min-w-0">
            <span className="flex flex-wrap items-center gap-1.5">
              <span className="text-sm font-semibold">{sizeLabelOf(v.sizeCode)}</span>
              {!v.id && (
                <span className="rounded-full bg-primary-soft px-1.5 py-0.5 text-[10px] font-medium text-primary">
                  {t("newBadge")}
                </span>
              )}
              {percent !== null && (
                <span className="rounded-full bg-secondary-light px-1.5 py-0.5 text-[10px] font-medium text-secondary-light-foreground">
                  −{percent}%
                </span>
              )}
              {!v.isActive && (
                <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                  {t("inactiveBadge")}
                </span>
              )}
            </span>
            <span className="block truncate font-mono text-xs text-muted-foreground">
              {v.sku || "—"}
            </span>
          </span>
        </button>

        <div className="flex items-center gap-2">
          <InlineNumber
            value={v.price}
            label={`${t("price")} — ${label}`}
            suffix={brand.currency}
            inputMode="decimal"
            className="w-28"
            onChange={(price) => onUpdate({ price })}
          />
          <InlineNumber
            value={v.stock}
            label={`${t("stock")} — ${label}`}
            suffix={t("unitsShort")}
            type="number"
            className="w-24"
            onChange={(stock) => onUpdate({ stock })}
          />
          <label className="flex h-9 cursor-pointer items-center gap-1.5 px-1 text-xs text-muted-foreground">
            <Checkbox
              checked={v.isActive}
              onCheckedChange={(isActive) => onUpdate({ isActive })}
            />
            <span className="sr-only sm:not-sr-only">{t("variantActive")}</span>
            <span className="sr-only"> — {label}</span>
          </label>
        </div>
      </div>

      {comboWith && (
        <p
          className={cn(
            "px-3 pb-2 text-sm",
            soft ? "text-amber-800 dark:text-amber-300" : "text-destructive",
          )}
        >
          {t.rich("variantComboConflict", {
            // «показать» — прокрутка к варианту, с которым совпали.
            link: (chunks) => (
              <button
                type="button"
                onClick={() => onJump(comboWith.key)}
                className="font-semibold underline underline-offset-2 hover:no-underline"
              >
                {chunks}
              </button>
            ),
          })}
        </p>
      )}

      {/* Остальные поля — по раскрытию. */}
      {expanded && (
        <div className="grid gap-3 px-3 pb-3 sm:grid-cols-2">
          <SelectField
            label={t("size")}
            value={v.sizeCode}
            invalid={!!comboWith && strict}
            onChange={(sizeCode) => onUpdate({ sizeCode })}
          >
            {SIZE_CODES.map((code) => (
              <option key={code} value={code}>
                {sizeLabelOf(code)}
              </option>
            ))}
          </SelectField>
          <TextField
            label={t("sku")}
            value={v.sku}
            placeholder="BODY-WH-0-3M"
            mono
            error={skuWith ? t("variantSkuConflict", { name: labelOf(skuWith) }) : undefined}
            onChange={(sku) => onUpdate({ sku })}
          />
          <TextField
            label={t("colorRu")}
            value={v.colorRu}
            invalid={!!comboWith && strict}
            hint={t("colorMovesHint")}
            onChange={(colorRu) => onUpdate({ colorRu })}
          />
          <TextField
            label={t("colorAz")}
            value={v.colorAz}
            onChange={(colorAz) => onUpdate({ colorAz })}
          />
          <ColorField
            label={t("colorHex")}
            value={v.colorHex}
            onChange={(colorHex) => onUpdate({ colorHex })}
          />
          <TextField
            label={t("compareAtPrice")}
            inputMode="decimal"
            value={v.compareAtPrice}
            placeholder={t("compareAtPlaceholder")}
            suffix={brand.currency}
            error={compareAtInvalid ? t("compareAtTooLow") : undefined}
            hint={percent !== null ? t("discountHint", { percent }) : undefined}
            onChange={(compareAtPrice) => onUpdate({ compareAtPrice })}
          />

          <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
            {/* Проставить эту же старую цену остальным вариантам — по кнопке. */}
            {canApplyCompareAt && v.compareAtPrice.trim() !== "" ? (
              <button
                type="button"
                onClick={onApplyCompareAtToAll}
                className="text-sm font-medium text-primary hover:underline"
              >
                {t("applyCompareAtToAll")}
              </button>
            ) : (
              <span />
            )}
            <button
              type="button"
              onClick={onRemove}
              className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="size-4" aria-hidden />
              {t("removeVariant")}
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

// Маленькое поле прямо в строке: без подписи сверху (подпись — в aria-label),
// единица измерения внутри поля.
function InlineNumber({
  value,
  label,
  suffix,
  type = "text",
  inputMode,
  className,
  onChange,
}: {
  value: string;
  label: string;
  suffix: string;
  type?: "text" | "number";
  inputMode?: "decimal" | "numeric";
  className?: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className={cn("relative", className)}>
      <input
        type={type}
        min={type === "number" ? 0 : undefined}
        inputMode={inputMode}
        value={value}
        aria-label={label}
        onChange={(e) => onChange(e.target.value)}
        className={cn(CONTROL_CLASS, "h-9 pr-10 tabular-nums")}
      />
      <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[11px] text-muted-foreground">
        {suffix}
      </span>
    </div>
  );
}
