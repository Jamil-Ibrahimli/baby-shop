"use client";

import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { TextField } from "./form-fields";
import { Button } from "@/components/ui/button";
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
import { swapSkuSize } from "@/lib/variant-sku";

export type DuplicateValues = { sizeCode: string; stock: string; sku: string };

// Окно «Добавить размер»: новый размер в уже существующий цвет. Всё, что у
// нового варианта ОТЛИЧАЕТСЯ от исходного, вводится здесь — размер, остаток и
// артикул. Цвет, цена и прочее переносятся как есть, поэтому вариант появляется
// в списке готовым и править его не нужно.
export function VariantDuplicateDialog({
  title,
  summary,
  sourceSku,
  sourceSizeCode,
  freeSizes,
  sizeLabelOf,
  skuOwner,
  onDuplicate,
  trigger,
  triggerClassName,
}: {
  title: string;
  /** «0–3 мес · Белый» — с чего снимаем копию. */
  summary: string;
  sourceSku: string;
  sourceSizeCode: string;
  /** Размеры, которых у этого цвета ещё нет. */
  freeSizes: string[];
  sizeLabelOf: (code: string) => string;
  /** Чей это артикул среди вариантов формы («3–6 мес · Белый») или null. */
  skuOwner: (sku: string) => string | null;
  onDuplicate: (values: DuplicateValues) => void;
  trigger: ReactNode;
  triggerClassName?: string;
}) {
  const t = useTranslations("Admin.Products");
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        className={cn(
          "inline-flex items-center gap-1 rounded-md text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
          triggerClassName,
        )}
      >
        {trigger}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-bold">{title}</DialogTitle>
          <DialogDescription>
            {summary} — {t("duplicateHint")}
          </DialogDescription>
        </DialogHeader>

        {freeSizes.length === 0 ? (
          <p className="rounded-xl bg-surface p-3 text-sm text-muted-foreground">
            {t("duplicateNoFreeSizes")}
          </p>
        ) : (
          // Форма монтируется заново при каждом открытии окна (попап закрытым
          // не рендерится), поэтому поля всегда стартуют с начальных значений.
          <DuplicateForm
            sourceSku={sourceSku}
            sourceSizeCode={sourceSizeCode}
            freeSizes={freeSizes}
            sizeLabelOf={sizeLabelOf}
            skuOwner={skuOwner}
            onSubmit={(values) => {
              setOpen(false);
              onDuplicate(values);
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function DuplicateForm({
  sourceSku,
  sourceSizeCode,
  freeSizes,
  sizeLabelOf,
  skuOwner,
  onSubmit,
}: {
  sourceSku: string;
  sourceSizeCode: string;
  freeSizes: string[];
  sizeLabelOf: (code: string) => string;
  skuOwner: (sku: string) => string | null;
  onSubmit: (values: DuplicateValues) => void;
}) {
  const t = useTranslations("Admin.Products");
  const [sizeCode, setSizeCode] = useState(freeSizes[0]);
  const [stock, setStock] = useState("0");
  // null — артикул не трогали: подсказка следует за выбранным размером
  // («BODY-WH-0-3M» → «BODY-WH-3-6M»). Тронули — дальше только то, что ввёл админ.
  const [skuInput, setSkuInput] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);

  const sku = skuInput ?? swapSkuSize(sourceSku, sourceSizeCode, sizeCode);
  const trimmed = sku.trim();
  const owner = trimmed ? skuOwner(trimmed) : null;
  const skuError = !trimmed
    ? t("duplicateSkuRequired")
    : owner !== null
      ? t("variantSkuConflict", { name: owner })
      : undefined;
  const stockInvalid = stock.trim() === "" || Number(stock) < 0;
  const canSubmit = !skuError && !stockInvalid;

  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        setTouched(true);
        if (canSubmit) onSubmit({ sizeCode, stock: stock.trim(), sku: trimmed });
      }}
    >
      <fieldset>
        <legend className="mb-1.5 text-xs font-medium text-muted-foreground">
          {t("size")}
        </legend>
        {/* Кнопки, а не список: размеров немного, и выбор виден сразу. */}
        <div className="flex flex-wrap gap-2">
          {freeSizes.map((code) => (
            <button
              key={code}
              type="button"
              aria-pressed={code === sizeCode}
              onClick={() => setSizeCode(code)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-sm transition-colors",
                code === sizeCode
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card hover:border-primary/40",
              )}
            >
              {sizeLabelOf(code)}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-3 sm:grid-cols-2">
        <TextField
          label={t("sku")}
          value={sku}
          mono
          // Совпадение с чужим артикулом показываем сразу — иначе непонятно,
          // почему кнопка не жмётся. Пустой — после попытки создать.
          error={touched || owner !== null ? skuError : undefined}
          onChange={(next) => setSkuInput(next.toUpperCase())}
        />
        <TextField
          label={t("stock")}
          type="number"
          min={0}
          value={stock}
          suffix={t("unitsShort")}
          invalid={stockInvalid}
          onChange={setStock}
        />
      </div>

      <DialogFooter>
        <DialogClose render={<Button type="button" variant="outline" />}>
          {t("duplicateCancel")}
        </DialogClose>
        <Button type="submit" disabled={!canSubmit}>
          {t("duplicateCreate")}
        </Button>
      </DialogFooter>
    </form>
  );
}
