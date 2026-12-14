"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Palette } from "lucide-react";
import { CONTROL_CLASS, ColorField, TextField } from "./form-fields";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { colorKey } from "@/lib/color";
import { SIZE_CODES } from "@/lib/constants";
import { parseMajorToMinor } from "@/lib/discount";
import { skuFromBase } from "@/lib/variant-sku";
import { brand } from "@/config/brand";
import type { VariantItem } from "./product-form-types";

export type NewVariant = Omit<VariantItem, "key">;

type SizeRow = {
  on: boolean;
  /** null — артикул ещё не трогали, он следует за шаблоном. */
  sku: string | null;
  stock: string;
};

// Окно «Добавить цвет»: один цвет сразу во всех нужных размерах. Цвет, цена и
// основа артикула вводятся один раз, по размерам — только галочка, артикул и
// остаток. Раньше каждый размер добавлялся отдельной карточкой с повтором
// цвета, его названия на az и HEX.
export function VariantColorDialog({
  existingColorKeys,
  skuOwner,
  sizeLabelOf,
  onCreate,
}: {
  /** Цвета, которые у товара уже есть (через colorKey). */
  existingColorKeys: Set<string>;
  /** Чей это артикул среди уже добавленных вариантов («0–3 мес · Белый») или null. */
  skuOwner: (sku: string) => string | null;
  sizeLabelOf: (code: string) => string;
  onCreate: (variants: NewVariant[]) => void;
}) {
  const t = useTranslations("Admin.Products");
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-input py-3 text-sm font-medium text-muted-foreground transition-colors hover:border-primary hover:bg-primary-soft/50 hover:text-primary">
        <Palette className="size-4" aria-hidden />
        {t("addColor")}
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-bold">{t("addColorTitle")}</DialogTitle>
          <DialogDescription>{t("addColorHint")}</DialogDescription>
        </DialogHeader>
        {/* Попап закрытым не рендерится — форма при каждом открытии чистая. */}
        <ColorForm
          existingColorKeys={existingColorKeys}
          skuOwner={skuOwner}
          sizeLabelOf={sizeLabelOf}
          onSubmit={(variants) => {
            setOpen(false);
            onCreate(variants);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function ColorForm({
  existingColorKeys,
  skuOwner,
  sizeLabelOf,
  onSubmit,
}: {
  existingColorKeys: Set<string>;
  skuOwner: (sku: string) => string | null;
  sizeLabelOf: (code: string) => string;
  onSubmit: (variants: NewVariant[]) => void;
}) {
  const t = useTranslations("Admin.Products");
  const [colorRu, setColorRu] = useState("");
  const [colorAz, setColorAz] = useState("");
  const [colorHex, setColorHex] = useState("");
  const [price, setPrice] = useState("");
  const [compareAt, setCompareAt] = useState("");
  const [skuBase, setSkuBase] = useState("");
  const [rows, setRows] = useState<Record<string, SizeRow>>(() =>
    Object.fromEntries(
      SIZE_CODES.map((code) => [code, { on: true, sku: null, stock: "0" }]),
    ),
  );
  const [touched, setTouched] = useState(false);

  const skuOf = (code: string) => rows[code].sku ?? skuFromBase(skuBase, code);
  const setRow = (code: string, patch: Partial<SizeRow>) =>
    setRows((prev) => ({ ...prev, [code]: { ...prev[code], ...patch } }));

  const chosen = SIZE_CODES.filter((code) => rows[code].on);
  const allOn = chosen.length === SIZE_CODES.length;

  // --- проверки (те же правила, что у формы и сервера) ---
  const colorTaken = !!colorRu.trim() && existingColorKeys.has(colorKey(colorRu));
  // Сервер требует цвет на двух языках — проверяем то же самое здесь,
  // иначе ошибка всплыла бы только при сохранении товара.
  const colorError = !colorRu.trim()
    ? t("Errors.variant_color")
    : colorTaken
      ? t("addColorTaken")
      : undefined;
  const colorAzError = !colorAz.trim() ? t("Errors.variant_color") : undefined;
  const priceMinor = parseMajorToMinor(price);
  const compareMinor = parseMajorToMinor(compareAt);
  const priceError = priceMinor === null || priceMinor <= 0 ? t("addColorPriceRequired") : undefined;
  const compareError =
    compareAt.trim() && (compareMinor === null || (priceMinor !== null && compareMinor <= priceMinor))
      ? t("compareAtTooLow")
      : undefined;

  // Артикулы: пустой, занятый другим вариантом или повтор внутри окна.
  const seen = new Map<string, string>();
  const skuErrors: Record<string, string | undefined> = {};
  for (const code of chosen) {
    const sku = skuOf(code).trim();
    if (!sku) {
      skuErrors[code] = t("duplicateSkuRequired");
      continue;
    }
    const owner = skuOwner(sku);
    if (owner) skuErrors[code] = t("variantSkuConflict", { name: owner });
    else if (seen.has(sku)) skuErrors[code] = t("addColorSkuRepeat", { size: seen.get(sku)! });
    seen.set(sku, sizeLabelOf(code));
  }
  const stockBad = chosen.some((code) => rows[code].stock.trim() === "" || Number(rows[code].stock) < 0);

  const valid =
    !colorError &&
    !colorAzError &&
    !priceError &&
    !compareError &&
    chosen.length > 0 &&
    !stockBad &&
    chosen.every((code) => !skuErrors[code]);

  function submit(e: FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (!valid) return;
    onSubmit(
      chosen.map((code) => ({
        sku: skuOf(code).trim(),
        sizeCode: code,
        colorRu: colorRu.trim(),
        colorAz: colorAz.trim(),
        colorHex: colorHex.trim(),
        price: price.trim(),
        compareAtPrice: compareAt.trim(),
        stock: rows[code].stock.trim(),
        isActive: true,
      })),
    );
  }

  // Совпадение цвета видно сразу — иначе админ заполнит всё окно зря.
  const show = (err: string | undefined, always = false) =>
    touched || always ? err : undefined;

  return (
    <form className="grid gap-4" onSubmit={submit}>
      <div className="grid gap-3 sm:grid-cols-3">
        <TextField
          label={t("colorRu")}
          value={colorRu}
          error={show(colorError, colorTaken)}
          onChange={setColorRu}
        />
        <TextField
          label={t("colorAz")}
          value={colorAz}
          error={show(colorAzError)}
          onChange={setColorAz}
        />
        <ColorField label={t("colorHex")} value={colorHex} onChange={setColorHex} />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <TextField
          label={t("price")}
          inputMode="decimal"
          value={price}
          placeholder="12.90"
          suffix={brand.currency}
          error={show(priceError)}
          onChange={setPrice}
        />
        <TextField
          label={t("compareAtPrice")}
          inputMode="decimal"
          value={compareAt}
          placeholder={t("compareAtPlaceholder")}
          suffix={brand.currency}
          error={show(compareError, !!compareAt.trim())}
          onChange={setCompareAt}
        />
        <TextField
          label={t("skuBase")}
          value={skuBase}
          placeholder="BODY-WH"
          mono
          hint={t("skuBaseHint")}
          onChange={(next) => setSkuBase(next.toUpperCase())}
        />
      </div>

      <fieldset className="rounded-xl bg-surface p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <legend className="text-sm font-semibold">{t("addColorSizes")}</legend>
          <button
            type="button"
            onClick={() =>
              setRows((prev) =>
                Object.fromEntries(
                  SIZE_CODES.map((code) => [code, { ...prev[code], on: !allOn }]),
                ),
              )
            }
            className="text-xs font-medium text-primary hover:underline"
          >
            {allOn ? t("addColorNone") : t("addColorAll")}
          </button>
        </div>

        <div className="hidden grid-cols-[9rem_1fr_6.5rem] gap-2 px-1 pb-1 text-xs text-muted-foreground sm:grid">
          <span>{t("size")}</span>
          <span>{t("sku")}</span>
          <span>{t("stock")}</span>
        </div>

        <ul className="flex flex-col gap-2">
          {SIZE_CODES.map((code) => {
            const row = rows[code];
            const err = row.on ? skuErrors[code] : undefined;
            // Совпадение с чужим артикулом видно сразу, пустой — после попытки.
            const shownErr = err && (touched || skuOwner(skuOf(code).trim())) ? err : undefined;
            return (
              <li
                key={code}
                className="grid grid-cols-[1fr_6.5rem] items-start gap-2 sm:grid-cols-[9rem_1fr_6.5rem]"
              >
                <label className="col-span-2 flex h-10 cursor-pointer items-center gap-2.5 text-sm sm:col-span-1">
                  <Checkbox
                    checked={row.on}
                    onCheckedChange={(on) => setRow(code, { on })}
                  />
                  <span className={cn(!row.on && "text-muted-foreground")}>
                    {sizeLabelOf(code)}
                  </span>
                </label>
                <div>
                  <input
                    value={skuOf(code)}
                    disabled={!row.on}
                    aria-label={`${t("sku")} — ${sizeLabelOf(code)}`}
                    aria-invalid={shownErr ? true : undefined}
                    onChange={(e) =>
                      setRow(code, { sku: e.target.value.toUpperCase() })
                    }
                    className={cn(CONTROL_CLASS, "font-mono")}
                  />
                  {shownErr && (
                    <p className="mt-1 text-xs text-destructive">{shownErr}</p>
                  )}
                </div>
                <div className="relative">
                  <input
                    type="number"
                    min={0}
                    value={row.stock}
                    disabled={!row.on}
                    aria-label={`${t("stock")} — ${sizeLabelOf(code)}`}
                    onChange={(e) => setRow(code, { stock: e.target.value })}
                    className={cn(CONTROL_CLASS, "pr-9")}
                  />
                  <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-muted-foreground">
                    {t("unitsShort")}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
        {touched && chosen.length === 0 && (
          <p className="mt-2 text-xs text-destructive">{t("addColorNoSizes")}</p>
        )}
      </fieldset>

      <DialogFooter>
        <DialogClose render={<Button type="button" variant="outline" />}>
          {t("duplicateCancel")}
        </DialogClose>
        <Button type="submit" disabled={touched && !valid}>
          {chosen.length > 0
            ? t("addColorCreate", { count: chosen.length })
            : t("addColorCreateEmpty")}
        </Button>
      </DialogFooter>
    </form>
  );
}
