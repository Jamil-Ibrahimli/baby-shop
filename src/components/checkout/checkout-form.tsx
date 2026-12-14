"use client";

import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { placeOrder, type PlaceOrderState } from "@/lib/order-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Locale } from "@/i18n/routing";

export function CheckoutForm({
  locale,
  defaultName,
  defaultEmail,
  totalLabel,
}: {
  locale: Locale;
  defaultName: string;
  defaultEmail: string;
  /** Итоговая сумма — для липкой панели с кнопкой на телефоне. */
  totalLabel: string;
}) {
  const t = useTranslations("Checkout");
  const [isGift, setIsGift] = useState(false);
  // Успех обрабатывается серверным redirect() в placeOrder — на клиенте ловим
  // только ошибки валидации/наличия (state.error), форма остаётся на месте.
  const [state, formAction, pending] = useActionState<
    PlaceOrderState,
    FormData
  >(placeOrder, {});

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <input type="hidden" name="locale" value={locale} />

      {/* Контакты */}
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-base font-semibold">
          {t("contactsTitle")}
        </legend>
        <Field
          id="name"
          label={t("name")}
          required
          defaultValue={defaultName}
          autoComplete="name"
        />
        <Field
          id="phone"
          label={t("phone")}
          type="tel"
          required
          autoComplete="tel"
        />
        <Field
          id="email"
          label={t("email")}
          type="email"
          defaultValue={defaultEmail}
          autoComplete="email"
        />
      </fieldset>

      {/* Адрес */}
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-base font-semibold">
          {t("addressTitle")}
        </legend>
        <Field
          id="city"
          label={t("city")}
          required
          autoComplete="address-level2"
        />
        <Field
          id="line1"
          label={t("line1")}
          required
          autoComplete="address-line1"
        />
        <Field id="line2" label={t("line2")} autoComplete="address-line2" />
        <div className="grid grid-cols-2 gap-3">
          <Field
            id="postalCode"
            label={t("postalCode")}
            autoComplete="postal-code"
          />
          <Field
            id="country"
            label={t("country")}
            autoComplete="country-name"
          />
        </div>
      </fieldset>

      {/* Подарок */}
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-base font-semibold">
          {t("giftTitle")}
        </legend>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-border px-3.5 text-sm has-checked:border-primary has-checked:bg-primary-soft sm:min-h-10">
          <input
            type="checkbox"
            name="isGift"
            checked={isGift}
            onChange={(e) => setIsGift(e.target.checked)}
            className="size-5 accent-primary"
          />
          {t("isGift")}
        </label>
        {isGift && (
          <textarea
            name="giftMessage"
            rows={2}
            placeholder={t("giftMessagePlaceholder")}
            className="w-full rounded-xl border border-border bg-background p-3 text-base outline-none sm:text-sm focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
          />
        )}
      </fieldset>

      {/* Комментарий */}
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-base font-semibold">
          {t("commentTitle")}
        </legend>
        <textarea
          name="comment"
          rows={2}
          placeholder={t("commentPlaceholder")}
          className="w-full rounded-xl border border-border bg-background p-3 text-base outline-none sm:text-sm focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      </fieldset>

      {/* «Оплата при получении» — на телефоне сводка свёрнута, а честное
          условие оплаты должно быть перед глазами до нажатия кнопки. */}
      <p className="text-xs text-muted-foreground lg:hidden">
        {t("paymentNote")}
      </p>

      {state.error && (
        <p className="text-sm text-destructive">{t(`Errors.${state.error}`)}</p>
      )}

      {/* На телефоне кнопка с суммой — липкая панель над нижней навигацией
          (тот же элемент, fixed до sm; data-buy-bar растит спейсер в layout).
          Форма длинная, и листать до конца ради кнопки неудобно. */}
      <div
        data-buy-bar
        className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 flex items-center gap-3 border-t border-border/60 bg-card/95 px-4 py-2.5 backdrop-blur sm:static sm:z-auto sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none"
      >
        <div className="flex flex-col leading-tight sm:hidden">
          <span className="text-xs text-muted-foreground">{t("total")}</span>
          <span className="text-lg font-bold whitespace-nowrap">
            {totalLabel}
          </span>
        </div>
        <Button
          type="submit"
          size="lg"
          disabled={pending}
          className="h-11 flex-1 rounded-full"
        >
          {t("submit")}
        </Button>
      </div>
    </form>
  );
}

function Field({
  id,
  label,
  type = "text",
  required = false,
  defaultValue,
  autoComplete,
}: {
  id: string;
  label: string;
  type?: string;
  required?: boolean;
  defaultValue?: string;
  /** Подсказка браузеру: телефон сам подставит имя, номер и адрес. */
  autoComplete?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>
        {label}
        {required && <span className="text-destructive"> *</span>}
      </Label>
      <Input
        id={id}
        name={id}
        type={type}
        required={required}
        defaultValue={defaultValue}
        autoComplete={autoComplete}
        // Крупное поле под палец; шрифт 16 px (у Input на телефоне) —
        // меньше iPhone при фокусе приближает страницу.
        className="h-11 rounded-xl px-3.5 sm:h-10"
      />
    </div>
  );
}
