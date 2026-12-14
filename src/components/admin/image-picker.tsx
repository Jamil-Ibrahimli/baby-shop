"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ImageOff, Trash2, Upload } from "lucide-react";

import { compressImage } from "@/lib/image-compress";
import { cn } from "@/lib/utils";

/**
 * Одна картинка в админке (баннер, фото категории): превью, загрузка, замена.
 *
 * Загрузка — через тот же роут, что и фото товаров (/api/admin/upload: там
 * проверка прав, типа и размера). Перед отправкой картинка сжимается в браузере.
 * Если передан onRemove — под превью есть «Убрать фото».
 */
export function ImagePicker({
  url,
  onChange,
  onRemove,
  labels,
  aspectClass = "aspect-[16/7]",
}: {
  url: string;
  onChange: (url: string) => void;
  onRemove?: () => void;
  labels: { upload: string; replace: string; hint?: string; remove?: string };
  /** Пропорции превью — под то, как картинка показывается на сайте. */
  aspectClass?: string;
}) {
  const tp = useTranslations("Admin.Products");
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File | undefined) {
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const fd = new FormData();
      fd.set("file", await compressImage(file));
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: fd,
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
          detail?: string;
        };
        setError(
          [tp(`UploadErrors.${data.error ?? "failed"}`), data.detail]
            .filter(Boolean)
            .join(" — "),
        );
        return;
      }
      const data = (await res.json()) as { url: string };
      onChange(data.url);
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={url}
          alt=""
          className={cn(
            "w-full rounded-xl border border-border object-cover",
            aspectClass,
          )}
        />
      ) : (
        <div
          className={cn(
            "flex w-full items-center justify-center rounded-xl border border-dashed border-input bg-surface text-muted-foreground",
            aspectClass,
          )}
        >
          <ImageOff className="size-6" aria-hidden />
        </div>
      )}

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={busy}
        className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-input py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:border-primary hover:bg-primary-soft/50 hover:text-primary disabled:opacity-60"
      >
        <Upload className="size-4" aria-hidden />
        {busy ? tp("uploading") : url ? labels.replace : labels.upload}
      </button>
      {url && onRemove && labels.remove && (
        <button
          type="button"
          onClick={onRemove}
          disabled={busy}
          className="inline-flex w-fit items-center gap-1.5 text-xs text-muted-foreground hover:text-destructive"
        >
          <Trash2 className="size-3.5" aria-hidden />
          {labels.remove}
        </button>
      )}
      {labels.hint && (
        <p className="text-xs text-muted-foreground">{labels.hint}</p>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => upload(e.target.files?.[0])}
      />
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
