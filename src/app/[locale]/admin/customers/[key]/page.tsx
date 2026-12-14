import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { setRequestLocale, getTranslations } from "next-intl/server";
import { hasLocale } from "next-intl";
import {
  ChevronRight,
  ClipboardList,
  Info,
  Mail,
  MapPin,
  MessageSquareText,
  Phone,
  Star,
  User,
} from "lucide-react";

import { routing, type Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { dateFormat, formatMoney, formatPrice } from "@/lib/format";
import { getAdminCustomer } from "@/lib/admin/customers";
import { OrderStatusBadge } from "@/components/admin/order-status-badge";

// Карточка клиента: контакты, сводка, адреса, все заказы и (у аккаунта) отзывы.
// Только просмотр — менять тут нечего: заказы правятся в своём разделе.
export default async function AdminCustomerPage({
  params,
}: {
  params: Promise<{ locale: string; key: string }>;
}) {
  const { locale, key } = await params;
  setRequestLocale(locale);
  const loc: Locale = hasLocale(routing.locales, locale)
    ? locale
    : routing.defaultLocale;

  const [t, customer] = await Promise.all([
    getTranslations("Admin.Customers"),
    getAdminCustomer(key),
  ]);
  if (!customer) notFound();

  const dateFmt = dateFormat(loc, { dateStyle: "medium" });
  const dateTimeFmt = dateFormat(loc, { dateStyle: "medium", timeStyle: "short" });
  const name = customer.name?.trim() || t("noName");
  const guest = customer.kind === "guest";
  const lastOrder = customer.orders[0];

  const stats = [
    { label: t("statOrders"), value: String(customer.orders.length) },
    {
      label: t("statSpent"),
      value: formatPrice(customer.spent, loc),
      hint: t("spentHint"),
    },
    { label: t("statAverage"), value: formatPrice(customer.averageOrder, loc) },
    {
      label: t("statLastOrder"),
      value: lastOrder ? dateFmt.format(lastOrder.createdAt) : "—",
    },
  ];

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
      <div className="mb-1 flex items-center gap-2 text-sm text-muted-foreground">
        <Link href="/admin" className="hover:text-foreground">
          {t("backToAdmin")}
        </Link>
        <span>/</span>
        <Link href="/admin/customers" className="hover:text-foreground">
          {t("title")}
        </Link>
        <span>/</span>
        <span className="truncate">{name}</span>
      </div>

      <div className="flex items-center gap-3">
        <span
          className={cn(
            "flex size-12 shrink-0 items-center justify-center rounded-full font-heading text-lg font-bold",
            guest ? "bg-muted text-muted-foreground" : "bg-primary-soft text-primary",
          )}
          aria-hidden
        >
          {name.charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0">
          <h1 className="flex flex-wrap items-center gap-2 font-heading text-2xl font-bold sm:text-3xl">
            <span className="truncate">{name}</span>
            <span
              className={cn(
                "rounded-full px-2.5 py-0.5 font-sans text-xs font-medium",
                guest ? "bg-muted text-muted-foreground" : "bg-primary-soft text-primary",
              )}
            >
              {guest ? t("kindGuest") : t("kindRegistered")}
            </span>
            {customer.isAdmin && (
              <span className="rounded-full bg-secondary-light px-2.5 py-0.5 font-sans text-xs font-medium text-secondary-light-foreground">
                {t("adminBadge")}
              </span>
            )}
          </h1>
          {customer.registeredAt && (
            <p className="mt-0.5 text-sm text-muted-foreground">
              {t("registeredSince", { date: dateFmt.format(customer.registeredAt) })}
            </p>
          )}
        </div>
      </div>

      {guest && (
        <p className="mt-4 flex items-start gap-2 rounded-2xl bg-surface p-3 text-sm text-muted-foreground">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          {t("guestNote")}
        </p>
      )}

      <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <div
            key={s.label}
            className="rounded-2xl border border-border bg-card p-4 shadow-sm"
          >
            <span className="block text-xs text-muted-foreground">{s.label}</span>
            <span className="mt-1.5 block font-heading text-xl font-bold sm:text-2xl">
              {s.value}
            </span>
            {s.hint && (
              <span className="block text-[11px] text-muted-foreground">{s.hint}</span>
            )}
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Section icon={User} title={t("contactsTitle")}>
          <ul className="flex flex-col gap-2 text-sm">
            {customer.phones.length === 0 && (
              <li className="text-muted-foreground">{t("noPhone")}</li>
            )}
            {customer.phones.map((p) => (
              <li key={p} className="flex items-center gap-2">
                <Phone className="size-4 text-muted-foreground" aria-hidden />
                <a href={`tel:${p}`} className="hover:underline">
                  {p}
                </a>
              </li>
            ))}
            {customer.emails.map((e) => (
              <li key={e} className="flex items-center gap-2">
                <Mail className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                <a href={`mailto:${e}`} className="break-all hover:underline">
                  {e}
                </a>
              </li>
            ))}
            {customer.otherNames.length > 0 && (
              <li className="text-xs text-muted-foreground">
                {t("otherNames", { names: customer.otherNames.join(", ") })}
              </li>
            )}
          </ul>
        </Section>

        <Section
          icon={MapPin}
          title={t("addressesTitle")}
          hint={guest ? t("addressesGuestHint") : undefined}
        >
          {customer.addresses.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("noAddresses")}</p>
          ) : (
            <ul className="flex flex-col gap-2 text-sm">
              {customer.addresses.map((a) => (
                <li key={a.id} className="flex items-start gap-2">
                  <MapPin
                    className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                    aria-hidden
                  />
                  <span>
                    {a.line}
                    {a.isDefault && (
                      <span className="ml-1.5 rounded-full bg-primary-soft px-2 py-0.5 text-[11px] font-medium text-primary">
                        {t("addressDefault")}
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>

      <Section
        icon={ClipboardList}
        title={t("ordersTitle")}
        hint={
          customer.cancelledCount > 0
            ? t("cancelledCount", { count: customer.cancelledCount })
            : undefined
        }
        className="mt-4"
      >
        {customer.orders.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t("noOrders")}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {customer.orders.map((o) => (
              <li key={o.id}>
                <Link
                  href={`/admin/orders/${o.id}`}
                  className="flex items-center gap-3 rounded-xl bg-surface p-3 transition-colors hover:bg-primary-soft"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">
                      {o.orderNumber}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {dateTimeFmt.format(o.createdAt)} ·{" "}
                      {t("itemsCount", { count: o._count.items })}
                    </span>
                  </span>
                  <OrderStatusBadge status={o.status} />
                  <span className="shrink-0 text-sm font-semibold">
                    {formatMoney(o.total, o.currency, loc)}
                  </span>
                  <ChevronRight
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-hidden
                  />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {!guest && (
        <Section icon={MessageSquareText} title={t("reviewsTitle")} className="mt-4">
          {customer.reviews.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("noReviews")}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {customer.reviews.map((r) => (
                <li key={r.id}>
                  <Link
                    href={`/admin/reviews#review-${r.id}`}
                    className="block rounded-xl bg-surface p-3 transition-colors hover:bg-primary-soft"
                  >
                    <span className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="font-semibold">
                        {loc === "az" ? r.product.nameAz : r.product.nameRu}
                      </span>
                      <span
                        className="inline-flex items-center gap-0.5 text-xs text-muted-foreground"
                        aria-label={`${r.rating}/5`}
                      >
                        <Star className="size-3.5 fill-current text-amber-500" aria-hidden />
                        {r.rating}
                      </span>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[11px] font-medium",
                          r.replyAt
                            ? "bg-primary-soft text-primary"
                            : "bg-secondary-light text-secondary-light-foreground",
                        )}
                      >
                        {r.replyAt ? t("replied") : t("notReplied")}
                      </span>
                      <span className="ml-auto text-xs text-muted-foreground">
                        {dateFmt.format(r.createdAt)}
                      </span>
                    </span>
                    <span className="mt-1 line-clamp-2 block text-sm text-muted-foreground">
                      {r.body}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Section>
      )}
    </main>
  );
}

function Section({
  icon: Icon,
  title,
  hint,
  className,
  children,
}: {
  icon: typeof User;
  title: string;
  hint?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      className={cn("rounded-2xl border border-border bg-card p-5 shadow-sm", className)}
    >
      <div className="mb-3 flex items-center gap-2">
        <span className="flex size-7 items-center justify-center rounded-full bg-primary-soft text-primary">
          <Icon className="size-4" aria-hidden />
        </span>
        <h2 className="font-heading text-base font-bold">{title}</h2>
        {hint && <span className="text-xs text-muted-foreground">· {hint}</span>}
      </div>
      {children}
    </section>
  );
}
