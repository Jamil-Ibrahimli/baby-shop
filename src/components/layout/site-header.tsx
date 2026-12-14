import { getTranslations } from "next-intl/server";
import { ShoppingBag } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Logo } from "@/components/brand/logo";
import { getCartCount } from "@/lib/cart";
import { getCustomerUnreadCount } from "@/lib/notifications";
import { auth } from "@/auth";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { AccountMenu } from "@/components/layout/account-menu";
import { NotificationBell } from "@/components/layout/notification-bell";
import { HidingHeader } from "@/components/layout/hiding-header";
import { MobileTabBar } from "@/components/layout/mobile-tab-bar";
import { AnnouncementBar } from "@/components/layout/announcement-bar";
import { getActiveAnnouncements } from "@/lib/announcements";
import { getCategoryTree } from "@/lib/catalog";
import { CatalogMenu } from "@/components/layout/catalog-menu";
import type { Locale } from "@/i18n/routing";

// Шапка сайта: бренд, каталог, язык, аккаунт, «колокольчик» покупателя, корзина.
export async function SiteHeader({ locale }: { locale: Locale }) {
  const t = await getTranslations("Header");
  const [count, announcements, categories] = await Promise.all([
    getCartCount(),
    getActiveAnnouncements(locale),
    getCategoryTree(locale),
  ]);
  const session = await auth();
  // Роль нужна меню профиля: у админа там появляется вход в админку.
  const isAdmin = session?.user?.role === "admin";
  // «Колокольчик» в шапке магазина — ВСЕГДА про покупателя, даже если вошёл
  // админ: шапка это витрина, и уводить с неё в админ-панель неожиданно.
  // Лента магазина живёт в самой админке (сайдбар → «Уведомления»),
  // там же и её собственный счётчик непрочитанных.
  const unread = session?.user
    ? await getCustomerUnreadCount(session.user.id)
    : 0;

  return (
    // Шапка отделяется от контента ЦВЕТОМ, а не линией: берёт мягкую подложку
    // surface (#F7F9F8) поверх белого фона страницы. Нижней границы нет
    // намеренно; полупрозрачность с размытием оставлена, поэтому контент под
    // шапкой просвечивает. Класс dark: оставлен на будущее — тёмная тема
    // сейчас выключена, см. src/app/[locale]/layout.tsx.
    //
    // Сам тег <header> и поведение «прячется при прокрутке вниз» — внутри
    // HidingHeader: ему нужен клиент, а здесь серверные запросы к сессии,
    // корзине и уведомлениям. Содержимое уходит туда через children.
    <>
      {/* Бегущая строка — в самом верху страницы, НАД шапкой и не липкая:
          при прокрутке уезжает и больше не возвращается, а шапка остаётся.
          Так принято у магазинов, и место на экране тратится один раз.
          Нет включённых фраз — нет полосы. */}
      <AnnouncementBar items={announcements} label={t("announcements")} />
      <HidingHeader className="border-b border-border bg-card">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-4 px-4 sm:px-6">
          <Link href="/" aria-label={t("home")} className="shrink-0">
            <Logo />
          </Link>
          <nav className="ml-2 hidden sm:block">
            <CatalogMenu
              tree={categories}
              labels={{
                catalog: t("catalog"),
                allProducts: t("catalogMenu.allProducts"),
                saleTitle: t("catalogMenu.saleTitle"),
                saleText: t("catalogMenu.saleText"),
                saleCta: t("catalogMenu.saleCta"),
              }}
            />
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <LocaleSwitcher />
            {/* key={unread}: когда сервер пересчитал счётчик (переход по страницам,
              revalidate после «прочитано»), компонент пересоздаётся с новым
              начальным значением. Синхронизировать состояние через эффект
              нельзя — правило React 19 set-state-in-effect. */}
            {session?.user && (
              <NotificationBell
                key={unread}
                initialCount={unread}
                label={t("notifications")}
              />
            )}
            {/* Профиль и корзина на телефоне живут в нижней панели (MobileTabBar),
              в шапке их прячем, чтобы не дублировать. */}
            {session?.user ? (
              <div className="hidden sm:block">
                <AccountMenu
                  name={session.user.name ?? session.user.email ?? ""}
                  isAdmin={isAdmin}
                />
              </div>
            ) : (
              <Link
                href="/login"
                className="hidden text-sm sm:inline text-muted-foreground transition-colors hover:text-foreground"
              >
                {t("signIn")}
              </Link>
            )}
            <Link
              href="/cart"
              aria-label={t("cart")}
              className="relative hidden size-9 items-center sm:inline-flex justify-center rounded-full transition-colors hover:bg-muted"
            >
              <ShoppingBag className="size-5" aria-hidden />
              {count > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
                  {count}
                </span>
              )}
            </Link>
          </div>
        </div>
      </HidingHeader>
      <MobileTabBar
        cartCount={count}
        signedIn={!!session?.user}
        labels={{
          nav: t("mobileNav"),
          home: t("tabHome"),
          catalog: t("catalog"),
          cart: t("cart"),
          profile: t("tabProfile"),
          signIn: t("signIn"),
        }}
      />
    </>
  );
}
