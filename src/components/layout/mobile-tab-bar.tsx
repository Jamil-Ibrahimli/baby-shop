"use client";

import { Home, LayoutGrid, ShoppingBag, User, type LucideIcon } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

type Tab = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Какие разделы считаются «этой» вкладкой (путь без локали). */
  match: (path: string) => boolean;
  badge?: number;
};

/**
 * Нижняя панель навигации — только на телефоне (sm:hidden).
 *
 * Зачем: на узком экране в шапке помещались лишь логотип, язык и иконки, а до
 * каталога можно было добраться только с главной. Панель внизу — под большим
 * пальцем, как в приложениях магазинов: четыре главных места всегда на виду.
 *
 * Рендерится из SiteHeader, но СОСЕДОМ шапки, а не внутри: шапка прячется
 * через transform, а transform у предка ломает position: fixed — панель
 * уезжала бы вместе с шапкой.
 *
 * Клиентская только ради подсветки активной вкладки (нужен текущий путь);
 * счётчик корзины и состояние входа приходят готовыми с сервера.
 */
export function MobileTabBar({
  labels,
  cartCount,
  signedIn,
}: {
  labels: { nav: string; home: string; catalog: string; cart: string; profile: string; signIn: string };
  cartCount: number;
  signedIn: boolean;
}) {
  const pathname = usePathname();

  const tabs: Tab[] = [
    { href: "/", label: labels.home, icon: Home, match: (p) => p === "/" },
    {
      href: "/catalog",
      label: labels.catalog,
      icon: LayoutGrid,
      // Товар открывают из каталога — вкладка остаётся подсвеченной.
      match: (p) => p.startsWith("/catalog") || p.startsWith("/product"),
    },
    {
      href: "/cart",
      label: labels.cart,
      icon: ShoppingBag,
      match: (p) => p.startsWith("/cart") || p.startsWith("/checkout"),
      badge: cartCount,
    },
    {
      // Гостю — сразу на вход: кабинет без аккаунта всё равно туда отправит.
      href: signedIn ? "/account" : "/login",
      label: signedIn ? labels.profile : labels.signIn,
      icon: User,
      match: (p) =>
        ["/account", "/login", "/register", "/notifications", "/order"].some((s) =>
          p.startsWith(s),
        ),
    },
  ];

  return (
    <nav
      aria-label={labels.nav}
      // pb с safe-area: на iPhone без кнопки «Домой» снизу полоса жестов,
      // без отступа иконки лежали бы прямо под ней.
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border/60 bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden"
    >
      <ul className="grid h-16 grid-cols-4">
        {tabs.map(({ href, label, icon: Icon, match, badge }) => {
          const active = match(pathname);
          return (
            <li key={label}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-full flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                {/* Активная вкладка — иконка на мягкой «пилюле», как в
                    современных мобильных интерфейсах: заметно, но не кричит. */}
                <span
                  className={cn(
                    "relative flex h-7 w-12 items-center justify-center rounded-full transition-colors",
                    active && "bg-primary-light",
                  )}
                >
                  <Icon className="size-5" aria-hidden />
                  {badge ? (
                    <span className="absolute -top-1 right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground">
                      {badge}
                    </span>
                  ) : null}
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
