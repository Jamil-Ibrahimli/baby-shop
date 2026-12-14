import "server-only";
import { prisma } from "@/lib/prisma";
import type { Locale } from "@/i18n/routing";

/** Фразы бегущей строки для витрины: только включённые, в порядке показа, на языке сайта. */
export async function getActiveAnnouncements(locale: Locale): Promise<string[]> {
  const rows = await prisma.announcementItem.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: { textRu: true, textAz: true },
  });
  return rows
    .map((r) => (locale === "az" ? r.textAz : r.textRu).trim())
    .filter(Boolean);
}
