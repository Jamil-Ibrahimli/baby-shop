"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import {
  deleteAnnouncement,
  moveAnnouncement,
  saveAnnouncement,
  setAnnouncementActive,
} from "@/lib/admin/announcement-actions";
import { cn } from "@/lib/utils";
import { CheckField, TextField } from "./form-fields";
import type { AdminAnnouncement } from "@/lib/admin/announcements";

/**
 * Фразы бегущей строки: правка текста ru/az, «скрыть/показать» одной кнопкой
 * (фраза остаётся в списке и возвращается без перепечатки), порядок стрелками,
 * удаление с подтверждением и форма новой фразы.
 */
export function AnnouncementManager({ items }: { items: AdminAnnouncement[] }) {
  const t = useTranslations("Admin.Announcements");
  const [adding, setAdding] = useState(false);
  const visible = items.filter((i) => i.isActive).length;

  return (
    <div className="flex flex-col gap-3">
      {items.length === 0 && !adding && (
        <p className="rounded-2xl border border-dashed border-border bg-card p-6 text-center text-sm text-muted-foreground">
          {t("empty")}
        </p>
      )}

      {items.length > 0 && (
        <p className="text-sm text-muted-foreground">
          {t("visibleCount", { visible, total: items.length })}
        </p>
      )}

      {items.map((item, i) => (
        // Ключ с датой правки: после сохранения сервер присылает новую версию,
        // и карточка пересоздаётся с ней, а не держит старый черновик.
        <AnnouncementCard
          key={`${item.id}:${item.updatedAt.toISOString()}`}
          item={item}
          position={i + 1}
          total={items.length}
        />
      ))}

      {adding ? (
        <NewAnnouncementForm onDone={() => setAdding(false)} />
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="flex items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border bg-card/60 p-4 text-sm font-semibold text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
        >
          <Plus className="size-4" aria-hidden />
          {t("add")}
        </button>
      )}
    </div>
  );
}

function errorText(t: ReturnType<typeof useTranslations>, code?: string) {
  if (!code) return null;
  return code === "text_required" || code === "text_too_long"
    ? t(`Errors.${code}`)
    : t("Errors.generic");
}

function AnnouncementCard({
  item,
  position,
  total,
}: {
  item: AdminAnnouncement;
  position: number;
  total: number;
}) {
  const t = useTranslations("Admin.Announcements");
  const router = useRouter();
  const [textRu, setTextRu] = useState(item.textRu);
  const [textAz, setTextAz] = useState(item.textAz);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const dirty = textRu !== item.textRu || textAz !== item.textAz;

  function run(action: () => Promise<{ error?: string }>) {
    setError(null);
    start(async () => {
      const res = await action();
      if (res.error) {
        setError(errorText(t, res.error));
        return;
      }
      router.refresh();
    });
  }

  return (
    <section
      className={cn(
        "flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm",
        !item.isActive && "bg-card/60",
      )}
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-heading text-sm font-bold">
          {t("itemNumber", { number: position })}
          {!item.isActive && (
            <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground">
              {t("hidden")}
            </span>
          )}
        </span>
        <div className="flex items-center gap-1">
          {/* Скрыть/показать — сразу, без «Сохранить»: это переключатель, а не правка текста. */}
          <button
            type="button"
            onClick={() =>
              run(() => setAnnouncementActive(item.id, !item.isActive))
            }
            disabled={pending}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-40"
          >
            {item.isActive ? (
              <EyeOff className="size-4" aria-hidden />
            ) : (
              <Eye className="size-4" aria-hidden />
            )}
            {item.isActive ? t("hide") : t("show")}
          </button>
          <button
            type="button"
            onClick={() => run(() => moveAnnouncement(item.id, "up"))}
            disabled={pending || position === 1}
            aria-label={t("moveUp")}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted disabled:opacity-40"
          >
            <ArrowUp className="size-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => run(() => moveAnnouncement(item.id, "down"))}
            disabled={pending || position === total}
            aria-label={t("moveDown")}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted disabled:opacity-40"
          >
            <ArrowDown className="size-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => {
              if (window.confirm(t("confirmDelete")))
                run(() => deleteAnnouncement(item.id));
            }}
            disabled={pending}
            className="inline-flex items-center gap-1 rounded-lg p-1.5 text-sm text-muted-foreground hover:text-destructive"
          >
            <Trash2 className="size-4" aria-hidden />
            <span className="sr-only sm:not-sr-only">{t("delete")}</span>
          </button>
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-2">
        <TextField label={t("textRu")} value={textRu} onChange={setTextRu} />
        <TextField label={t("textAz")} value={textAz} onChange={setTextAz} />
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      {dirty && (
        <div className="flex flex-wrap gap-3">
          <Button
            onClick={() =>
              run(() =>
                saveAnnouncement({
                  id: item.id,
                  textRu,
                  textAz,
                  isActive: item.isActive,
                }),
              )
            }
            disabled={pending}
            className="rounded-full"
          >
            {t("save")}
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setTextRu(item.textRu);
              setTextAz(item.textAz);
              setError(null);
            }}
            disabled={pending}
            className="rounded-full"
          >
            {t("cancel")}
          </Button>
        </div>
      )}
    </section>
  );
}

function NewAnnouncementForm({ onDone }: { onDone: () => void }) {
  const t = useTranslations("Admin.Announcements");
  const router = useRouter();
  const [textRu, setTextRu] = useState("");
  const [textAz, setTextAz] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function create() {
    setError(null);
    start(async () => {
      const res = await saveAnnouncement({ textRu, textAz, isActive });
      if (res.error) {
        setError(errorText(t, res.error));
        return;
      }
      onDone();
      router.refresh();
    });
  }

  return (
    <section className="flex flex-col gap-3 rounded-2xl border border-primary/40 bg-card p-4 shadow-sm">
      <span className="font-heading text-sm font-bold">{t("newItem")}</span>
      <div className="grid gap-3 sm:grid-cols-2">
        <TextField
          label={t("textRu")}
          value={textRu}
          onChange={setTextRu}
          placeholder={t("placeholderRu")}
        />
        <TextField
          label={t("textAz")}
          value={textAz}
          onChange={setTextAz}
          placeholder={t("placeholderAz")}
        />
      </div>
      <CheckField
        label={t("isActive")}
        checked={isActive}
        onChange={setIsActive}
        hint={t("isActiveHint")}
      />
      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap gap-3">
        <Button onClick={create} disabled={pending} className="rounded-full">
          {t("create")}
        </Button>
        <Button
          variant="outline"
          onClick={onDone}
          disabled={pending}
          className="rounded-full"
        >
          {t("cancel")}
        </Button>
      </div>
    </section>
  );
}
