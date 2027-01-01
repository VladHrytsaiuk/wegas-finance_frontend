import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { uk } from "date-fns/locale";

import { useMoneyRequests } from "../../../hooks/useChildMoney";
import { useTrusted } from "../../../hooks/useTrusted";
import { useUserRole } from "../../../hooks/useUserRole";
import { getUsersApi } from "../../../services/apiUsers";
import { useCategoryReview } from "../../../hooks/useCategoryReview";
import { plural } from "../../../mobile/plural";
import { getAssetOffersApi } from "../../../services/apiAssets";
import { getPhoneApi } from "../../../services/apiPhone";
import { getInboxApi, getInboxMatchesApi, PENDING_INBOX_STATUSES } from "../../../services/apiInbox";
import { getShoppingListsApi } from "../../../services/apiShopping";
import { formatMoney } from "../../../utils/helpers";
import { receiptTitle } from "../Inbox/inboxLabels";

// Завдання на Огляді: те, що без людини не вирішити. Виконане зникає саме.

export interface HasykTask {
  key: string;
  icon: "receipt" | "phone" | "category" | "shopping" | "asset" | "money" | "access";
  /** Магазин: за назвою шукаємо логотип. */
  shop?: string;
  amount?: string;
  title: string;
  text?: string;
  action: string;
  /** Без адреси дія відкриває «Уточніть категорії». */
  to?: string;
}

export type TakenByHasyk = { receipts: boolean; categories: boolean };

/** Більше чеків окремими картками гортати довше, ніж відкрити список. */
const RECEIPTS = 3;

/** Копійки показуємо, лише коли вони є: у картці важить місце. */
const short = (minor: number, currency: string, language: string) => formatMoney(minor, currency, language, minor % 100 !== 0);

const when = (at: number) => format(new Date(at), "d MMMM", { locale: uk });

export function useHasykTasks(receipts: number, language: string) {
  const inbox = useQuery({
    queryKey: ["inbox", "mobile-pending"],
    queryFn: () => getInboxApi({ status: [...PENDING_INBOX_STATUSES], limit: 100 }),
    enabled: receipts > 0,
  });
  const found = useQuery({ queryKey: ["inbox", "matches"], queryFn: getInboxMatchesApi, enabled: receipts > 0 });
  const phone = useQuery({ queryKey: ["phone"], queryFn: getPhoneApi, retry: false, staleTime: 60_000 });
  const review = useCategoryReview();
  const shopping = useQuery({ queryKey: ["shopping-lists"], queryFn: getShoppingListsApi });
  const offers = useQuery({ queryKey: ["asset-offers"], queryFn: () => getAssetOffersApi(), retry: false, staleTime: 5 * 60_000 });

  const { isStartupper, isLoading: roleLoading } = useUserRole();
  const asked = useMoneyRequests(!roleLoading && !isStartupper);
  const trusted = useTrusted(!roleLoading && !isStartupper);
  const family = useQuery({ queryKey: ["users"], queryFn: getUsersApi });

  const tasks: HasykTask[] = [];

  // Мовчання відкриє доступ, тож запит не можна проґавити.
  for (const t of trusted.data?.given.filter((g) => g.state === "waiting") ?? []) {
    tasks.push({
      key: `trusted-${t.id}`,
      icon: "access",
      title: `${family.data?.find((u) => u.id === t.trusted_id)?.name ?? "Довірена людина"} просить доступ`,
      text: `Відкриється ${when(t.opens_at)}`,
      action: "Вирішити",
      to: "/settings/trusted",
    });
  }

  // Дитина чекає на людину, а не на застосунок: її прохання першими.
  for (const request of isStartupper ? [] : (asked.data ?? [])) {
    tasks.push({
      key: `ask-${request.id}`,
      icon: "money",
      title: `${family.data?.find((u) => u.id === request.user_id)?.name ?? "Дитина"}${request.reading_goal_id ? ": читацьку ціль досягнуто" : request.chore_id ? ": справу зроблено" : " просить гроші"}`,
      text: request.reason || undefined,
      amount: short(request.amount, request.currency, language),
      action: request.chore_id || request.reading_goal_id ? "Підтвердити" : "Відповісти",
      to: `/dashboard?ask=${request.id}`,
    });
  }

  const waiting = phone.data?.waiting ?? [];
  if (waiting.length === 1) {
    const [op] = waiting;
    tasks.push({
      key: `phone-${op.id}`,
      icon: "phone",
      title: op.choices?.length ? "Якою карткою платили?" : "Куди записати?",
      text: op.merchant || op.source,
      shop: op.merchant,
      amount: short(op.amount, op.currency, language),
      action: "Вибрати рахунок",
      to: `/settings/phone?pick=${op.id}`,
    });
  } else if (waiting.length > 1) {
    tasks.push({
      key: "phone",
      icon: "phone",
      title: "Куди записати?",
      text: `${waiting.length} ${plural(waiting.length, "оплата", "оплати", "оплат")} з телефону`,
      action: "Вибрати рахунки",
      to: "/settings/phone",
    });
  }

  const entries = receipts > 0 ? (inbox.data?.data ?? []) : [];
  const shown = entries.length > RECEIPTS ? RECEIPTS - 1 : RECEIPTS;
  for (const entry of entries.slice(0, shown)) {
    const match = found.data?.find((m) => m.inbox_id === entry.id);
    const name = receiptTitle(entry);
    const day = entry.occurred_at ?? entry.created_at;
    tasks.push({
      key: `receipt-${entry.id}`,
      icon: "receipt",
      title: name,
      shop: name,
      amount: entry.total == null ? undefined : short(entry.total, entry.currency || "UAH", language),
      text: match
        ? "Чек, є схожа оплата"
        : entry.total == null
          ? "Чек без суми"
          : day
            ? `Чек, ${when(day)}`
            : "Чек",
      action: match ? "Порівняти" : "Розібрати",
      to: `/inbox/${entry.id}`,
    });
  }
  if (entries.length > shown) {
    const rest = (inbox.data?.total ?? entries.length) - shown;
    tasks.push({
      key: "receipts",
      icon: "receipt",
      title: `Ще ${rest} ${plural(rest, "чек", "чеки", "чеків")}`,
      action: "До чеків",
      to: "/transactions?filter=inbox",
    });
  }

  if (review.groups.length > 0) {
    const count = review.groups.reduce((sum, g) => sum + g.ids.length, 0);
    tasks.push({
      key: "categories",
      icon: "category",
      title: "Уточніть категорії",
      text: `${count} ${plural(count, "операція", "операції", "операцій")}`,
      action: "Уточнити",
    });
  }

  for (const list of shopping.data ?? []) {
    const asked = list.items.filter((i) => !i.is_bought && i.maybe_name);
    if (asked.length === 0) continue;
    tasks.push({
      key: `shopping-${list.id}`,
      icon: "shopping",
      title: "Це вже куплено?",
      text: asked.map((i) => i.name).join(", "),
      action: "Відповісти",
      to: `/shopping/${list.id}`,
    });
  }

  const [offer] = offers.data ?? [];
  if (offer) {
    tasks.push({
      key: `asset-${offer.transaction_id}-${offer.name}`,
      icon: "asset",
      title: "Додати в активи?",
      text: offer.name,
      amount: short(offer.price, offer.currency, language),
      action: "Переглянути",
      to: `/transactions/${offer.transaction_id}`,
    });
  }

  const ready = !inbox.isLoading && !found.isLoading && !phone.isLoading && !asked.isLoading && !trusted.isLoading;
  return {
    tasks: ready ? tasks : [],
    /** Що вже показує слайдер: у «Потребує уваги» цього не повторюємо. */
    taken: {
      receipts: !ready || entries.length > 0,
      categories: !ready || review.groups.length > 0,
    },
    /** Картки зʼявляються разом: порада не має тікати з-під пальця. */
    ready,
  };
}
