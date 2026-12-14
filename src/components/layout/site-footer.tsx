import { getTranslations } from "next-intl/server";
import { MapPin, Phone, Mail } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { Logo } from "@/components/brand/logo";
import {
  InstagramIcon,
  WhatsAppIcon,
} from "@/components/brand/social-icons";
import { brand } from "@/config/brand";
import type { Locale } from "@/i18n/routing";

/**
 * Подвал витрины. Всё содержимое — из config/brand.ts и messages, поэтому при
 * смене бренда меняется вместе с ним.
 * Ссылки ведём ТОЛЬКО на существующие страницы: «Доставка», «О нас» и прочих
 * страниц в проекте пока нет, а ссылка в никуда хуже её отсутствия.
 *
 * На телефоне подвал сжат примерно вдвое: логотип и соцсети одной строкой,
 * блок «Магазин» скрыт (Каталог / Корзина / Аккаунт уже есть в нижней панели
 * навигации, дублировать их незачем), контакты — крупные строки под палец.
 */
export async function SiteFooter({ locale }: { locale: Locale }) {
  const [t, tHeader, tCatalog] = await Promise.all([
    getTranslations("Footer"),
    getTranslations("Header"),
    getTranslations("Catalog"),
  ]);

  const whatsappDigits = brand.contacts.whatsapp.replace(/[^\d]/g, "");
  const year = new Date().getFullYear();

  return (
    <footer className="mt-8 border-t border-border bg-surface sm:mt-12">
      <div className="mx-auto grid w-full max-w-6xl gap-5 px-4 py-6 sm:grid-cols-2 sm:gap-8 sm:px-6 sm:py-10 lg:grid-cols-4">
        {/* Бренд */}
        {/* Телефон: сетка «логотип | соцсети» в одну строку, слоган под ними.
            Десктоп: обычная колонка. */}
        <div className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 sm:flex sm:flex-col sm:items-start sm:gap-3 lg:col-span-2">
          <Link href="/" aria-label={tHeader("home")} className="w-fit">
            <Logo />
          </Link>
          <p className="col-span-2 row-start-2 max-w-sm text-sm text-muted-foreground">
            {brand.tagline[locale]}
          </p>
          <div className="flex items-center gap-2 sm:mt-1">
            <a
              href={`https://wa.me/${whatsappDigits}`}
              target="_blank"
              rel="noreferrer"
              aria-label="WhatsApp"
              className="inline-flex size-10 items-center justify-center rounded-full bg-card text-foreground shadow-sm transition-colors hover:text-primary sm:size-9"
            >
              <WhatsAppIcon />
            </a>
            <a
              href={brand.contacts.instagram}
              target="_blank"
              rel="noreferrer"
              aria-label="Instagram"
              className="inline-flex size-10 items-center justify-center rounded-full bg-card text-foreground shadow-sm transition-colors hover:text-primary sm:size-9"
            >
              <InstagramIcon />
            </a>
          </div>
        </div>

        {/* Магазин */}
        <nav className="hidden flex-col gap-2 sm:flex" aria-label={t("shopTitle")}>
          <h2 className="font-heading text-sm font-bold">{t("shopTitle")}</h2>
          <FooterLink href="/catalog">{tHeader("catalog")}</FooterLink>
          <FooterLink href="/catalog?sale=1">
            {tCatalog("Filters.onSale")}
          </FooterLink>
          <FooterLink href="/cart">{tHeader("cart")}</FooterLink>
          <FooterLink href="/account">{tHeader("account")}</FooterLink>
        </nav>

        {/* Контакты */}
        <div className="flex flex-col sm:gap-2">
          <h2 className="mb-1 font-heading text-sm font-bold sm:mb-0">
            {t("contactsTitle")}
          </h2>
          <a
            href={`tel:${brand.contacts.phone.replace(/\s/g, "")}`}
            className="inline-flex min-h-10 w-fit items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground sm:min-h-0"
          >
            <Phone className="size-3.5 shrink-0" aria-hidden />
            {brand.contacts.phone}
          </a>
          <a
            href={`mailto:${brand.contacts.email}`}
            className="inline-flex min-h-10 w-fit items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground sm:min-h-0"
          >
            <Mail className="size-3.5 shrink-0" aria-hidden />
            {brand.contacts.email}
          </a>
          <p className="inline-flex items-start gap-2 py-2.5 text-sm text-muted-foreground sm:py-0">
            <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            {brand.contacts.address[locale]}
          </p>
        </div>
      </div>

      {/* Нижняя строка: копирайт и честная приписка про оплату */}
      <div className="border-t border-border">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-1 px-4 py-4 text-xs text-muted-foreground sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-2 sm:px-6">
          <span>{t("copyright", { year, shop: brand.name })}</span>
          <span>{t("paymentNote")}</span>
        </div>
      </div>
    </footer>
  );
}

function FooterLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="w-fit text-sm text-muted-foreground transition-colors hover:text-foreground"
    >
      {children}
    </Link>
  );
}
