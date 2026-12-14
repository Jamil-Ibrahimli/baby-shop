// Подсказки артикулов для админки. Это именно ПОДСКАЗКИ: админ видит каждый
// артикул до создания варианта и может его поправить. Сохраняется то, что
// стоит в поле, — сервер ничего не дописывает.

/** Кусок артикула для размера: «0-3m» → «0-3M». */
export function skuSizePart(sizeCode: string): string {
  return sizeCode.toUpperCase();
}

/** Артикул по шаблону «основа-РАЗМЕР»: «BODY-WH» + «3-6m» → «BODY-WH-3-6M». */
export function skuFromBase(base: string, sizeCode: string): string {
  const b = base.trim();
  return b ? `${b}-${skuSizePart(sizeCode)}` : "";
}

/**
 * Артикул для нового размера на основе артикула исходного варианта: если в нём
 * есть кусок старого размера — меняем его на новый («BODY-WH-0-3M» → «BODY-WH-3-6M»).
 * Не нашли — возвращаем как есть, админ поправит сам.
 */
export function swapSkuSize(sku: string, fromSize: string, toSize: string): string {
  const from = skuSizePart(fromSize);
  const at = sku.toUpperCase().lastIndexOf(from);
  if (at < 0) return sku;
  return sku.slice(0, at) + skuSizePart(toSize) + sku.slice(at + from.length);
}
