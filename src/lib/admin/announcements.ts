import "server-only";
import { prisma } from "@/lib/prisma";

// Все фразы бегущей строки для админки — включая скрытые, в порядке показа.
export async function getAdminAnnouncements() {
  return prisma.announcementItem.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
}

export type AdminAnnouncement = Awaited<
  ReturnType<typeof getAdminAnnouncements>
>[number];
