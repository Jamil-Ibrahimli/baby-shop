import { setRequestLocale, getTranslations } from "next-intl/server";
import { hasLocale } from "next-intl";
import { ChevronDown, ShoppingBag } from "lucide-react";
import { routing, type Locale } from "@/i18n/routing";
import { getCart } from "@/lib/cart";
import { auth } from "@/auth";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { formatPrice } from "@/lib/format";
import { CheckoutForm } from "@/components/checkout/checkout-form";

export default async function CheckoutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const loc: Locale = hasLocale(routing.locales, locale)
    ? locale
    : routing.defaultLocale;

  const t = await getTranslations("Checkout");
  const [cart, session] = await Promise.all([getCart(loc), auth()]);

  // Пустая корзина.
  if (cart.items.length === 0) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-6 py-20 text-center">
        <ShoppingBag className="size-10 text-muted-foreground" aria-hidden />
        <h1 className="text-xl font-semibold">{t("Empty.title")}</h1>
        <p className="text-sm text-muted-foreground">
          {t("Empty.description")}
        </p>
        <Link
          href="/catalog"
          className={buttonVariants({ className: "mt-2 rounded-full" })}
        >
          {t("Empty.cta")}
        </Link>
      </main>
    );
  }

  const totalLabel = formatPrice(cart.subtotalMinor, loc);
  // Состав заказа — общий для сводки десктопа и раскрывашки телефона.
  const summaryList = (
    <ul className="flex flex-col gap-2 text-sm">
      {cart.items.map((i) => (
        <li key={i.id} className="flex justify-between gap-3">
          <span className="min-w-0">
            <span className="block truncate">{i.name}</span>
            <span className="text-xs text-muted-foreground">
              {i.sizeLabel} · {i.color} × {i.quantity}
            </span>
          </span>
          <span className="shrink-0 font-medium">
            {formatPrice(i.lineTotalMinor, loc)}
          </span>
        </li>
      ))}
    </ul>
  );

  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
      <h1 className="mb-6 text-2xl font-semibold sm:text-3xl">{t("title")}</h1>

      {cart.hasIssues && (
        <div className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl border border-destructive/40 bg-destructive/5 p-4 text-sm">
          <span className="text-destructive">{t("issuesWarning")}</span>
          <Link
            href="/cart"
            className={buttonVariants({
              variant: "outline",
              size: "sm",
              className: "rounded-full",
            })}
          >
            {t("backToCart")}
          </Link>
        </div>
      )}

      {/* Телефон: состав заказа СВЕРХУ, свёрнутым — сводка десктопа стояла
          бы под длинной формой, и что именно заказываешь, видно было бы только
          в самом конце. Сумма видна и без раскрытия. */}
      <details className="group mb-6 rounded-2xl border border-border bg-card lg:hidden">
        <summary className="flex cursor-pointer list-none items-center gap-2 p-4 text-sm [&::-webkit-details-marker]:hidden">
          <span className="font-semibold">{t("summaryTitle")}</span>
          <span className="text-muted-foreground">
            · {t("itemsCount", { count: cart.count })}
          </span>
          <span className="ml-auto font-semibold">{totalLabel}</span>
          <ChevronDown
            className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
            aria-hidden
          />
        </summary>
        <div className="border-t border-border px-4 py-3">{summaryList}</div>
      </details>

      <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
        <CheckoutForm
          locale={loc}
          defaultName={session?.user?.name ?? ""}
          defaultEmail={session?.user?.email ?? ""}
          totalLabel={totalLabel}
        />

        {/* Сводка заказа (десктоп) */}
        <aside className="hidden lg:block">
          <div className="sticky top-[calc(var(--header-h,3.5rem)+1.5rem)] flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
            <h2 className="text-base font-semibold">{t("summaryTitle")}</h2>
            {summaryList}
            <div className="mt-1 flex items-center justify-between border-t border-border pt-3 text-lg font-semibold">
              <span>{t("total")}</span>
              <span>{totalLabel}</span>
            </div>
            <p className="text-xs text-muted-foreground">{t("paymentNote")}</p>
          </div>
        </aside>
      </div>
    </main>
  );
}
