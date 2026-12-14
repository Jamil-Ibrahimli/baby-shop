import { setRequestLocale, getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import { getAdminAnnouncements } from "@/lib/admin/announcements";
import { AnnouncementManager } from "@/components/admin/announcement-manager";

// Бегущая строка под шапкой витрины: фразы ru/az, показ/скрытие, порядок.
// Права проверяет оболочка админки (app/[locale]/admin/layout.tsx).
export default async function AdminAnnouncementsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const [t, items] = await Promise.all([
    getTranslations("Admin.Announcements"),
    getAdminAnnouncements(),
  ]);

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
      <div className="mb-1 flex items-center gap-2 text-sm text-muted-foreground">
        <Link href="/admin" className="hover:text-foreground">
          {t("backToAdmin")}
        </Link>
        <span>/</span>
        <span>{t("title")}</span>
      </div>
      <h1 className="font-heading text-2xl font-bold sm:text-3xl">
        {t("title")}
      </h1>
      <p className="mt-1 mb-5 text-sm text-muted-foreground">{t("lead")}</p>

      <AnnouncementManager items={items} />
    </main>
  );
}
