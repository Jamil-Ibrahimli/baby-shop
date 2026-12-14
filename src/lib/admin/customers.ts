import "server-only";
import { prisma } from "@/lib/prisma";
import { brand } from "@/config/brand";
import { requireAdmin } from "@/lib/admin/guard";

// Раздел «Клиенты» админки. Новых таблиц нет — клиент собирается из того, что уже
// лежит в базе:
//  • ЗАРЕГИСТРИРОВАННЫЙ — строка User (один аккаунт = один клиент);
//  • ГОСТЬ — заказы без userId, сгруппированные по номеру телефона. Телефон при
//    оформлении обязателен, а связь с покупателем идёт именно по нему, поэтому для
//    владельца «этот номер заказывал трижды» — это и есть один клиент.
// Гостевой заказ НЕ приклеиваем к аккаунту с тем же телефоном: одним номером
// может пользоваться вся семья, а склейка чужих заказов к аккаунту — хуже, чем
// две строки одного человека.
//
// Пагинации нет (как и во всём проекте) — агрегируем в памяти; для небольшого
// магазина это сотни строк. Когда вырастет — переносить подсчёт в SQL.

export type CustomerKind = "registered" | "guest";
export type CustomerFilter = "all" | CustomerKind;

/** Ключ клиента в URL: `u-<userId>` или `g-<цифры телефона>`. */
export type CustomerKey = `u-${string}` | `g-${string}`;

export type CustomerSummary = {
  key: CustomerKey;
  kind: CustomerKind;
  name: string | null;
  email: string | null;
  phone: string | null;
  isAdmin: boolean;
  registeredAt: Date | null;
  ordersCount: number;
  /** Сумма заказов в валюте магазина, БЕЗ отменённых (минорные единицы). */
  spent: number;
  lastOrderAt: Date | null;
};

/**
 * Номер → только цифры в международном виде, чтобы одна и та же запись,
 * набранная по-разному, давала один ключ: «+994 (50) 123-45-67», «00994501234567»
 * и «0501234567» → «994501234567». Пусто — если цифр нет вовсе.
 */
export function normalizePhone(raw: string): string {
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  else if (digits.startsWith("0")) digits = brand.phoneCountryCode + digits.slice(1);
  return digits;
}

/** Ключ карточки клиента для заказа — чтобы со страницы заказа перейти к клиенту. */
export function customerKeyForOrder(o: {
  userId: string | null;
  customerPhone: string;
}): CustomerKey | null {
  if (o.userId) return `u-${o.userId}`;
  const phone = normalizePhone(o.customerPhone);
  return phone ? `g-${phone}` : null;
}

export function parseCustomerFilter(raw: string | undefined): CustomerFilter {
  return raw === "registered" || raw === "guest" ? raw : "all";
}

/** Разбор ключа из URL. Мусор → null (страница отдаст 404). */
function parseCustomerKey(
  raw: string,
): { kind: "registered"; userId: string } | { kind: "guest"; phone: string } | null {
  const value = decodeURIComponent(raw);
  if (value.startsWith("u-") && value.length > 2) {
    return { kind: "registered", userId: value.slice(2) };
  }
  if (/^g-\d+$/.test(value)) return { kind: "guest", phone: value.slice(2) };
  return null;
}

/** Деньги клиента: отменённые не считаем (денег не было), чужую валюту — тоже. */
function countsAsSpent(o: { status: string; currency: string }): boolean {
  return o.status !== "cancelled" && o.currency === brand.currency;
}

/** Все клиенты магазина: сначала те, кто заказывал недавно, потом без заказов. */
export async function getAdminCustomers(): Promise<CustomerSummary[]> {
  await requireAdmin();

  const [users, orders] = await Promise.all([
    prisma.user.findMany({
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        addresses: {
          select: { phone: true },
          orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
          take: 1,
        },
      },
    }),
    prisma.order.findMany({
      orderBy: { createdAt: "desc" }, // первым в группе окажется самый свежий заказ
      select: {
        userId: true,
        customerName: true,
        customerPhone: true,
        customerEmail: true,
        status: true,
        currency: true,
        total: true,
        createdAt: true,
      },
    }),
  ]);

  const byKey = new Map<CustomerKey, CustomerSummary>();

  for (const u of users) {
    byKey.set(`u-${u.id}`, {
      key: `u-${u.id}`,
      kind: "registered",
      name: u.name,
      email: u.email,
      phone: u.addresses[0]?.phone ?? null,
      isAdmin: u.role === "admin",
      registeredAt: u.createdAt,
      ordersCount: 0,
      spent: 0,
      lastOrderAt: null,
    });
  }

  for (const o of orders) {
    let key: CustomerKey;
    if (o.userId) {
      key = `u-${o.userId}`;
    } else {
      const phone = normalizePhone(o.customerPhone);
      if (!phone) continue; // номер без цифр — не к кому привязать
      key = `g-${phone}`;
    }

    let c = byKey.get(key);
    if (!c) {
      // Первая (самая свежая) встреча гостя: имя и контакты — из последнего заказа.
      c = {
        key,
        kind: "guest",
        name: o.customerName,
        email: o.customerEmail,
        phone: o.customerPhone,
        isAdmin: false,
        registeredAt: null,
        ordersCount: 0,
        spent: 0,
        lastOrderAt: null,
      };
      byKey.set(key, c);
    }

    c.ordersCount += 1;
    if (countsAsSpent(o)) c.spent += o.total;
    c.lastOrderAt ??= o.createdAt;
    // У аккаунта нет поля телефона — берём из последнего заказа, если адреса нет.
    c.phone ??= o.customerPhone;
    c.email ??= o.customerEmail;
    c.name ??= o.customerName;
  }

  return [...byKey.values()].sort((a, b) => {
    const la = a.lastOrderAt?.getTime() ?? 0;
    const lb = b.lastOrderAt?.getTime() ?? 0;
    if (la !== lb) return lb - la;
    return (b.registeredAt?.getTime() ?? 0) - (a.registeredAt?.getTime() ?? 0);
  });
}

/** Поиск по имени, email и телефону (телефон — по цифрам, без учёта записи). */
export function matchesCustomerSearch(c: CustomerSummary, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (c.name?.toLowerCase().includes(q)) return true;
  if (c.email?.toLowerCase().includes(q)) return true;
  // Ищем по «сырым» цифрам: в запросе «50 123» и «501 23» — одни и те же цифры.
  const qDigits = q.replace(/\D/g, "");
  if (qDigits.length >= 3 && c.phone) {
    return c.phone.replace(/\D/g, "").includes(qDigits);
  }
  return false;
}

type CustomerReview = {
  id: string;
  rating: number;
  body: string;
  replyAt: Date | null;
  createdAt: Date;
  product: { nameRu: string; nameAz: string };
};

const ORDER_SELECT = {
  id: true,
  orderNumber: true,
  status: true,
  total: true,
  currency: true,
  customerName: true,
  customerPhone: true,
  customerEmail: true,
  shipCity: true,
  shipLine1: true,
  shipLine2: true,
  createdAt: true,
  _count: { select: { items: true } },
} as const;

/** Карточка клиента: контакты, заказы, адреса и (у аккаунта) отзывы. */
export async function getAdminCustomer(rawKey: string) {
  await requireAdmin();
  const parsed = parseCustomerKey(rawKey);
  if (!parsed) return null;

  if (parsed.kind === "registered") {
    const user = await prisma.user.findUnique({
      where: { id: parsed.userId },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
        addresses: { orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] },
        orders: { orderBy: { createdAt: "desc" }, select: ORDER_SELECT },
        reviews: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            rating: true,
            body: true,
            replyAt: true,
            createdAt: true,
            product: { select: { nameRu: true, nameAz: true } },
          },
        },
      },
    });
    if (!user) return null;

    return {
      kind: "registered" as const,
      name: user.name,
      otherNames: [] as string[],
      isAdmin: user.role === "admin",
      registeredAt: user.createdAt,
      emails: [user.email],
      phones: uniquePhones([
        ...user.addresses.map((a) => a.phone),
        ...user.orders.map((o) => o.customerPhone),
      ]),
      // Адреса аккаунта (из кабинета). Адреса доставки из заказов в них не дублируем.
      addresses: user.addresses.map((a) => ({
        id: a.id,
        line: [a.city, a.line1, a.line2].filter(Boolean).join(", "),
        isDefault: a.isDefault,
      })),
      orders: user.orders,
      reviews: user.reviews,
      ...orderStats(user.orders),
    };
  }

  // Гость: фильтровать по нормализованному номеру в SQL нельзя (в базе он
  // хранится как ввели), поэтому берём гостевые заказы и отбираем в памяти.
  const guestOrders = await prisma.order.findMany({
    where: { userId: null },
    orderBy: { createdAt: "desc" },
    select: ORDER_SELECT,
  });
  const orders = guestOrders.filter(
    (o) => normalizePhone(o.customerPhone) === parsed.phone,
  );
  if (orders.length === 0) return null;

  // Адреса гостя — места доставки из его заказов, без повторов.
  const seen = new Set<string>();
  const addresses: { id: string; line: string; isDefault: boolean }[] = [];
  for (const o of orders) {
    const line = [o.shipCity, o.shipLine1, o.shipLine2].filter(Boolean).join(", ");
    const k = line.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    addresses.push({ id: o.id, line, isDefault: false });
  }

  return {
    kind: "guest" as const,
    name: orders[0].customerName,
    // Гость мог представиться по-разному в разных заказах — показываем все имена.
    otherNames: unique(orders.slice(1).map((o) => o.customerName)).filter(
      (n) => n !== orders[0].customerName,
    ),
    isAdmin: false,
    registeredAt: null,
    emails: unique(orders.map((o) => o.customerEmail)),
    phones: uniquePhones(orders.map((o) => o.customerPhone)),
    addresses,
    orders,
    // Отзывы пишут только зарегистрированные. Тип — как у аккаунта, чтобы
    // страница работала с одной формой данных.
    reviews: [] as CustomerReview[],
    ...orderStats(orders),
  };
}

function orderStats(orders: { status: string; currency: string; total: number }[]) {
  const counted = orders.filter(countsAsSpent);
  const spent = counted.reduce((s, o) => s + o.total, 0);
  return {
    spent,
    // Средний чек — по тем же заказам, что и сумма (без отменённых).
    averageOrder: counted.length ? Math.round(spent / counted.length) : 0,
    cancelledCount: orders.filter((o) => o.status === "cancelled").length,
  };
}

function unique(values: (string | null)[]): string[] {
  return [...new Set(values.filter((v): v is string => !!v?.trim()))];
}

/** Номера без повторов: «050…» и «+994 50…» — один номер, оставляем первую запись. */
function uniquePhones(values: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of values) {
    const k = normalizePhone(v);
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(v);
  }
  return out;
}

export type AdminCustomerDetail = NonNullable<Awaited<ReturnType<typeof getAdminCustomer>>>;
