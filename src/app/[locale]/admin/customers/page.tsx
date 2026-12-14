import { setRequestLocale, getTranslations } from "next-intl/server";
import { hasLocale } from "next-intl";
import { ChevronRight, Search, Users, X } from "lucide-react";

import { routing, type Locale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { dateFormat, formatPrice } from "@/lib/format";
import {
  getAdminCustomers,
  matchesCustomerSearch,
  parseCustomerFilter,
  type CustomerFilter,
} from "@/lib/admin/customers";
import { Button } from "@/components/ui/button";

// Список клиентов: аккаунты + гости по телефону. Фильтр и поиск — через URL
// (?type=…&q=…): обычная GET-форма, работает без JS и переживает перезагрузку.
export default async function AdminCustomersPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ type?: string; q?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const loc: Locale = hasLocale(routing.locales, locale)
    ? locale
    : routing.defaultLocale;

  const sp = await searchParams;
  const filter = parseCustomerFilter(sp.type);
  const query = (sp.q ?? "").trim().slice(0, 100);

  const [t, customers] = await Promise.all([
    getTranslations("Admin.Customers"),
    getAdminCustomers(),
  ]);

  // Счётчики на табах — с учётом поиска: видно, где искать дальше.
  const found = customers.filter((c) => matchesCustomerSearch(c, query));
  const counts: Record<CustomerFilter, number> = {
    all: found.length,
    registered: found.filter((c) => c.kind === "registered").length,
    guest: found.filter((c) => c.kind === "guest").length,
  };
  const rows = filter === "all" ? found : found.filter((c) => c.kind === filter);

  const dateFmt = dateFormat(loc, { dateStyle: "medium" });

  const hrefFor = (type: CustomerFilter) => {
    const qs = new URLSearchParams();
    if (type !== "all") qs.set("type", type);
    if (query) qs.set("q", query);
    const s = qs.toString();
    return s ? `/admin/customers?${s}` : "/admin/customers";
  };

  const tabs: CustomerFilter[] = ["all", "registered", "guest"];

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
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
      <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>

      {/* Без action — форма уходит GET-запросом на текущий адрес (с локалью). */}
      <form role="search" className="mt-5 flex gap-2">
        {filter !== "all" && <input type="hidden" name="type" value={filter} />}
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <input
            type="search"
            name="q"
            defaultValue={query}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchPlaceholder")}
            // Те же классы, что у CONTROL_CLASS в form-fields.tsx. Импортировать его
            // сюда нельзя: модуль клиентский, и в серверный компонент пришла бы
            // не строка, а клиентская ссылка.
            className="h-10 w-full rounded-xl border border-input bg-card pr-3 pl-9 text-sm shadow-xs outline-none transition-colors hover:border-ring/60 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
        </div>
        <Button type="submit" className="h-10 rounded-xl px-4">
          {t("search")}
        </Button>
      </form>

      <nav className="mt-4 flex flex-wrap gap-2" aria-label={t("title")}>
        {tabs.map((tab) => (
          <Link
            key={tab}
            href={hrefFor(tab)}
            aria-current={tab === filter ? "page" : undefined}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition-colors",
              tab === filter
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card hover:border-primary/40",
            )}
          >
            {t(tab)}
            <span
              className={cn(
                "text-xs",
                tab === filter ? "opacity-80" : "text-muted-foreground",
              )}
            >
              {counts[tab]}
            </span>
          </Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <div className="mt-5 flex flex-col items-center rounded-2xl border border-dashed border-border bg-card px-6 py-16 text-center">
          <Users className="size-8 text-muted-foreground" aria-hidden />
          <p className="mt-3 font-medium">
            {query ? t("emptySearch", { query }) : t("empty")}
          </p>
          {query && (
            <Link
              href={filter === "all" ? "/admin/customers" : `/admin/customers?type=${filter}`}
              className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
            >
              <X className="size-3.5" aria-hidden />
              {t("resetSearch")}
            </Link>
          )}
        </div>
      ) : (
        <ul className="mt-5 flex flex-col gap-2.5">
          {rows.map((c) => {
            const name = c.name?.trim() || t("noName");
            const contacts = [c.phone, c.email].filter(Boolean).join(" · ");
            return (
              <li key={c.key}>
                <Link
                  href={`/admin/customers/${c.key}`}
                  className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm transition-colors hover:border-primary/40"
                >
                  <span
                    className={cn(
                      "flex size-10 shrink-0 items-center justify-center rounded-full font-heading font-bold",
                      c.kind === "registered"
                        ? "bg-primary-soft text-primary"
                        : "bg-muted text-muted-foreground",
                    )}
                    aria-hidden
                  >
                    {name.charAt(0).toUpperCase()}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-sm font-semibold">{name}</span>
                      <KindBadge
                        guest={c.kind === "guest"}
                        label={c.kind === "guest" ? t("kindGuest") : t("kindRegistered")}
                      />
                      {c.isAdmin && (
                        <span className="rounded-full bg-secondary-light px-2 py-0.5 text-[11px] font-medium text-secondary-light-foreground">
                          {t("adminBadge")}
                        </span>
                      )}
                    </span>
                    {contacts && (
                      <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                        {contacts}
                      </span>
                    )}
                    {/* На телефоне цифры уходят под имя, на десктопе — в колонку справа. */}
                    <span className="mt-1 block text-xs text-muted-foreground sm:hidden">
                      {c.ordersCount > 0
                        ? `${t("colOrders")}: ${c.ordersCount} · ${formatPrice(c.spent, loc)}`
                        : t("noOrdersYet")}
                    </span>
                  </span>

                  <span className="hidden shrink-0 text-right sm:block">
                    {c.ordersCount > 0 ? (
                      <>
                        <span className="block text-sm font-semibold">
                          {formatPrice(c.spent, loc)}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {t("colOrders")}: {c.ordersCount}
                          {c.lastOrderAt && ` · ${dateFmt.format(c.lastOrderAt)}`}
                        </span>
                      </>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        {t("noOrdersYet")}
                      </span>
                    )}
                  </span>

                  <ChevronRight
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-hidden
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}

function KindBadge({ guest, label }: { guest: boolean; label: string }) {
  return (
    <span
      className={cn(
        "rounded-full px-2 py-0.5 text-[11px] font-medium",
        guest
          ? "bg-muted text-muted-foreground"
          : "bg-primary-soft text-primary",
      )}
    >
      {label}
    </span>
  );
}
