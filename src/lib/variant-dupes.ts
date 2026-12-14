// Поиск повторов среди вариантов товара. Общий модуль: одни и те же правила
// работают и в форме админки (подсветка строк), и на сервере при сохранении.

import { colorKey } from "./color";

export type VariantCombo = { sizeCode: string; colorRu: string };

// Ключ пары «размер + цвет». В БД на неё стоит уникальность
// (@@unique([productId, sizeCode, colorRu])). Цвет нормализуем тем же ключом,
// что и для фото: «Белый» и «белый» — один цвет, иначе у товара появились бы
// два «одинаковых» цвета с одной галереей фото.
export function variantComboKey(v: VariantCombo): string {
  return `${v.sizeCode.trim()}::${colorKey(v.colorRu)}`;
}

// Индексы вариантов, у которых пара «размер + цвет» повторяется (все участники
// повтора, включая первый). Строки без цвета пропускаем — это ещё не заполненный
// вариант, про пустой цвет есть отдельная ошибка variant_color.
export function findDuplicateComboIndexes(variants: VariantCombo[]): Set<number> {
  return collectDuplicates(variants, (v) =>
    v.colorRu.trim() ? variantComboKey(v) : null,
  );
}

// Для подсветки в форме: «индекс повтора → индекс варианта, с которым он
// совпал». Ругаем только ПОЗДНИЙ вариант, а первый считаем оригиналом: копия
// всегда встаёт под оригиналом, поэтому поздний — это и есть копия, которую
// надо поправить. Подсветка обеих карточек не давала понять, какую из них трогать.
export function findComboConflicts(variants: VariantCombo[]): Map<number, number> {
  return collectConflicts(variants, (v) =>
    v.colorRu.trim() ? variantComboKey(v) : null,
  );
}

export function findSkuConflicts(variants: { sku: string }[]): Map<number, number> {
  return collectConflicts(variants, (v) => v.sku.trim() || null);
}

function collectConflicts<T>(
  items: T[],
  keyOf: (item: T) => string | null,
): Map<number, number> {
  const firstSeen = new Map<string, number>();
  const conflicts = new Map<number, number>();
  items.forEach((item, index) => {
    const key = keyOf(item);
    if (key === null) return;
    const first = firstSeen.get(key);
    if (first === undefined) firstSeen.set(key, index);
    else conflicts.set(index, first);
  });
  return conflicts;
}

function collectDuplicates<T>(
  items: T[],
  keyOf: (item: T) => string | null,
): Set<number> {
  const firstSeen = new Map<string, number>();
  const duplicates = new Set<number>();
  items.forEach((item, index) => {
    const key = keyOf(item);
    if (key === null) return;
    const first = firstSeen.get(key);
    if (first === undefined) {
      firstSeen.set(key, index);
      return;
    }
    duplicates.add(first);
    duplicates.add(index);
  });
  return duplicates;
}
