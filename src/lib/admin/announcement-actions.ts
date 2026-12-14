"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getAdminUser } from "@/lib/admin/guard";

export type AnnouncementActionState = { error?: string; ok?: boolean };

/** Длиннее строка не читается на бегу — это объявление, а не абзац. */
const MAX_LENGTH = 120;

// Строка живёт в шапке ВСЕЙ витрины — обновляем общий layout, и раздел админки.
function revalidateAnnouncements() {
  revalidatePath("/[locale]", "layout");
  revalidatePath("/[locale]/admin/announcements", "page");
}

export async function saveAnnouncement(input: {
  id?: string;
  textRu: string;
  textAz: string;
  isActive: boolean;
}): Promise<AnnouncementActionState> {
  if (!(await getAdminUser())) return { error: "forbidden" };

  const textRu = input.textRu.trim();
  const textAz = input.textAz.trim();
  // Оба языка обязательны: иначе на одной из версий сайта в строке была бы дыра.
  if (!textRu || !textAz) return { error: "text_required" };
  if (textRu.length > MAX_LENGTH || textAz.length > MAX_LENGTH)
    return { error: "text_too_long" };

  const data = { textRu, textAz, isActive: input.isActive };

  if (input.id) {
    await prisma.announcementItem.update({ where: { id: input.id }, data });
  } else {
    // Новая фраза встаёт в конец строки.
    const last = await prisma.announcementItem.findFirst({
      orderBy: { sortOrder: "desc" },
      select: { sortOrder: true },
    });
    await prisma.announcementItem.create({
      data: { ...data, sortOrder: (last?.sortOrder ?? 0) + 1 },
    });
  }

  revalidateAnnouncements();
  return { ok: true };
}

/** Скрыть / показать без удаления — фраза остаётся в списке админки. */
export async function setAnnouncementActive(
  id: string,
  isActive: boolean,
): Promise<AnnouncementActionState> {
  if (!(await getAdminUser())) return { error: "forbidden" };
  await prisma.announcementItem
    .update({ where: { id }, data: { isActive } })
    .catch(() => {});
  revalidateAnnouncements();
  return { ok: true };
}

export async function deleteAnnouncement(
  id: string,
): Promise<AnnouncementActionState> {
  if (!(await getAdminUser())) return { error: "forbidden" };
  await prisma.announcementItem.delete({ where: { id } }).catch(() => {});
  revalidateAnnouncements();
  return { ok: true };
}

/** Сдвинуть фразу: обмен местами с соседом (тот же приём, что у баннеров). */
export async function moveAnnouncement(
  id: string,
  direction: "up" | "down",
): Promise<AnnouncementActionState> {
  if (!(await getAdminUser())) return { error: "forbidden" };

  const all = await prisma.announcementItem.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: { id: true, sortOrder: true },
  });
  const index = all.findIndex((a) => a.id === id);
  if (index < 0) return { error: "not_found" };
  const target = direction === "up" ? index - 1 : index + 1;
  if (target < 0 || target >= all.length) return { ok: true };

  const a = all[index];
  const b = all[target];
  // Совпадающие номера (например, все нули) — расставляем по текущему порядку.
  const aOrder = a.sortOrder === b.sortOrder ? index : a.sortOrder;
  const bOrder = a.sortOrder === b.sortOrder ? target : b.sortOrder;

  await prisma.$transaction([
    prisma.announcementItem.update({ where: { id: a.id }, data: { sortOrder: bOrder } }),
    prisma.announcementItem.update({ where: { id: b.id }, data: { sortOrder: aOrder } }),
  ]);

  revalidateAnnouncements();
  return { ok: true };
}
