"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Upload, Trash2, ArrowUp, ArrowDown, Star } from "lucide-react";
import { Input } from "@/components/ui/input";
import { compressImage } from "@/lib/image-compress";
import { CONTROL_CLASS } from "./form-fields";
import { type ImageItem, newKey } from "./product-form-types";

// Загрузчик фото товара: файлы уходят на /api/admin/upload, обратно — URL.
// Управляет массивом изображений (порядок + alt ru/az). Контролируемый компонент.
// Порядок = порядок на сайте: первое фото — обложка карточки в каталоге,
// второе — показывается при наведении. Это подписано прямо на фото, чтобы
// владелец не выбирал обложку вслепую.
export function ImageUploader({
  images,
  onChange,
  tone = "surface",
}: {
  images: ImageItem[];
  onChange: (next: ImageItem[]) => void;
  /** Фон карточек фото: серый на белой секции, белый внутри серого блока цвета. */
  tone?: "surface" | "card";
}) {
  const t = useTranslations("Admin.Products");
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setError(null);
    setBusy(true);
    try {
      const uploaded: ImageItem[] = [];
      for (const original of Array.from(files)) {
        // Уменьшаем и переводим в WebP до отправки: снимок с телефона на 2–5 МБ
        // превращается в ~150 КБ. Если сжать не вышло — уйдёт оригинал.
        const file = await compressImage(original);
        const fd = new FormData();
        fd.set("file", file);
        const res = await fetch("/api/admin/upload", {
          method: "POST",
          body: fd,
        });
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as {
            error?: string;
            detail?: string;
          };
          // detail приходит только при сбое хранилища — показываем как подсказку,
          // иначе владелец магазина не знает, что именно проверять в настройках.
          setError(
            [t(`UploadErrors.${data.error ?? "failed"}`), data.detail]
              .filter(Boolean)
              .join(" — "),
          );
          continue;
        }
        const data = (await res.json()) as { url: string };
        uploaded.push({
          key: newKey(),
          url: data.url,
          altRu: "",
          altAz: "",
        });
      }
      if (uploaded.length) onChange([...images, ...uploaded]);
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function update(key: string, patch: Partial<ImageItem>) {
    onChange(images.map((im) => (im.key === key ? { ...im, ...patch } : im)));
  }
  function remove(key: string) {
    onChange(images.filter((im) => im.key !== key));
  }
  function makeCover(index: number) {
    const next = [...images];
    const [picked] = next.splice(index, 1);
    onChange([picked, ...next]);
  }
  function move(index: number, dir: -1 | 1) {
    const next = [...images];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  }

  return (
    <div className="flex flex-col gap-3">
      <div>
        {/* Зона загрузки: кнопка + подсказка одним блоком — привычный вид загрузчика. */}
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          className="flex w-full flex-col items-center gap-1 rounded-xl border border-dashed border-input px-4 py-5 text-center transition-colors hover:border-primary hover:bg-primary-soft/50 disabled:opacity-60"
        >
          <Upload className="size-5 text-muted-foreground" aria-hidden />
          <span className="text-sm font-medium">
            {busy ? t("uploading") : t("uploadImage")}
          </span>
          <span className="text-xs text-muted-foreground">
            {t("uploadHint")}
          </span>
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => handleFiles(e.target.files)}
        />
        {error && <p className="mt-2 text-sm text-destructive">{error}</p>}
      </div>

      {images.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("noImages")}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {images.map((im, i) => (
            <li
              key={im.key}
              className={
                tone === "card"
                  ? "flex gap-3 rounded-xl border border-border bg-card p-3"
                  : "flex gap-3 rounded-xl border border-border bg-surface p-3"
              }
            >
              <div className="relative shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={im.url}
                  alt=""
                  className="size-20 rounded-lg object-cover"
                />
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {i === 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground">
                      <Star className="size-3 fill-current" aria-hidden />
                      {t("cover")}
                    </span>
                  )}
                  {i === 1 && (
                    <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-medium text-primary">
                      {t("hoverPhoto")}
                    </span>
                  )}
                  {i > 0 && (
                    <button
                      type="button"
                      onClick={() => makeCover(i)}
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      {t("makeCover")}
                    </button>
                  )}
                </div>
                {/* Подписи нужны поиску и незрячим, но владельцу почти не нужны —
                    прячем под переключатель, чтобы не казались обязательными. */}
                <details className="group text-sm">
                  <summary className="cursor-pointer text-xs text-muted-foreground select-none hover:text-foreground">
                    {t("altToggle")}
                  </summary>
                  <div className="mt-2 flex flex-col gap-2">
                    <Input
                      className={CONTROL_CLASS}
                      value={im.altRu}
                      placeholder={t("altRu")}
                      onChange={(e) =>
                        update(im.key, { altRu: e.target.value })
                      }
                    />
                    <Input
                      className={CONTROL_CLASS}
                      value={im.altAz}
                      placeholder={t("altAz")}
                      onChange={(e) =>
                        update(im.key, { altAz: e.target.value })
                      }
                    />
                  </div>
                </details>
              </div>
              <div className="flex shrink-0 flex-col items-center gap-1">
                <button
                  type="button"
                  onClick={() => move(i, -1)}
                  disabled={i === 0}
                  aria-label={t("moveUp")}
                  className="rounded p-1 text-muted-foreground hover:bg-muted disabled:opacity-40"
                >
                  <ArrowUp className="size-4" aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => move(i, 1)}
                  disabled={i === images.length - 1}
                  aria-label={t("moveDown")}
                  className="rounded p-1 text-muted-foreground hover:bg-muted disabled:opacity-40"
                >
                  <ArrowDown className="size-4" aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => remove(im.key)}
                  aria-label={t("removeImage")}
                  className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-destructive"
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
