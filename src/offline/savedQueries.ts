import type { Query, QueryClient, QueryKey } from "@tanstack/react-query";

import type { ShoppingList } from "../services/apiShopping";
import { erase, eraseAll, readAll, write } from "./db";
import { startOutbox } from "./outbox";
import { withPendingShopping } from "./shopping";

// Останні побачені дані кожного екрана. Без мережі застосунок відкривається з
// ними, а з мережею показує їх одразу й оновлює слідом.

/** Лише те, що людина переглядає щодня. Адмінки, інвестицій і ключів тут немає. */
const KEPT = new Set([
  "accounts", "account", "assets", "asset", "banks", "books", "categories", "counterparties", "counterparty",
  "counterparty-categories", "exchangeRates", "goals", "goal", "inbox", "reminders", "shopping-lists", "stats",
  "tags", "templates", "transaction", "transactions", "transactions-infinite", "users", "utilityMeters",
  "wishlist-groups", "wishlist-items",
]);

const DAY = 24 * 60 * 60 * 1000;
const MAX_AGE = 30 * DAY;
const MAX_COUNT = 200;
const SAVE_DELAY = 1000;
/** Сховище іноді не відповідає; застосунок через це чекати не має. */
const RESTORE_LIMIT = 700;

interface SavedQuery {
  id: string;
  userId: string;
  /** Нова версія застосунку може чекати інших полів: старе їй не показуємо. */
  build: string;
  key: QueryKey;
  data: unknown;
  at: number;
}

const currentUser = () => (localStorage.getItem("token") ? localStorage.getItem("user_id") : null);
const isKept = (key: QueryKey) => typeof key[0] === "string" && KEPT.has(key[0]);

/** У нескінченній стрічці бережемо лише початок. */
function trimmed(data: unknown) {
  const list = data as { pages?: unknown[]; pageParams?: unknown[] } | undefined;
  return Array.isArray(list?.pages) && Array.isArray(list.pageParams)
    ? { ...list, pages: list.pages.slice(0, 1), pageParams: list.pageParams.slice(0, 1) }
    : data;
}

const waiting = new Map<string, Query>();
let timer: number | undefined;

function saveWaiting() {
  window.clearTimeout(timer);
  timer = undefined;
  const userId = currentUser();
  const records: SavedQuery[] = userId
    ? [...waiting.values()].map((query) => ({
        id: `${userId}:${query.queryHash}`,
        userId,
        build: __BUILD_ID__,
        key: query.queryKey,
        data: trimmed(query.state.data),
        at: query.state.dataUpdatedAt,
      }))
    : [];
  waiting.clear();
  // Не вистачило місця чи доступу: просто не буде чого показати без мережі.
  if (records.length) write("queries", records).catch(() => undefined);
}

export function keepQueries(client: QueryClient) {
  for (const key of KEPT) client.setQueryDefaults([key], { gcTime: DAY });
  client.getQueryCache().subscribe((event) => {
    if (event.type !== "updated" || event.action.type !== "success" || !isKept(event.query.queryKey)) return;
    waiting.set(event.query.queryHash, event.query);
    timer ??= window.setTimeout(saveWaiting, SAVE_DELAY);
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden" && waiting.size) saveWaiting();
  });
}

export async function restoreQueries(client: QueryClient) {
  const userId = currentUser();
  if (!userId) return clearSavedQueries();
  const load = (async () => {
    const [saved] = await Promise.all([readAll<SavedQuery>("queries"), startOutbox()]);
    const fresh = saved
      .filter((q) => q.userId === userId && q.build === __BUILD_ID__ && Date.now() - q.at < MAX_AGE)
      .sort((a, b) => b.at - a.at)
      .slice(0, MAX_COUNT);
    for (const query of fresh) {
      if (client.getQueryData(query.key) !== undefined) continue;
      // Галочки, поставлені без мережі, мають пережити й перезапуск.
      const data = query.key[0] === "shopping-lists" ? withPendingShopping(query.data as ShoppingList[]) : query.data;
      client.setQueryData(query.key, data, { updatedAt: query.at });
      // Збережене лише заповнює екран, поки йде відповідь: на іншому пристрої могло щось змінитись.
      void client.invalidateQueries({ queryKey: query.key, exact: true, refetchType: "none" });
    }
    const kept = new Set(fresh.map((q) => q.id));
    const stale = saved.filter((q) => !kept.has(q.id)).map((q) => q.id);
    if (stale.length) await erase("queries", stale);
  })().catch(() => undefined);
  await Promise.race([load, new Promise((resolve) => setTimeout(resolve, RESTORE_LIMIT))]);
}

/** Вихід або інший акаунт: чужих грошей на пристрої не лишаємо. */
export function clearSavedQueries() {
  waiting.clear();
  eraseAll("queries").catch(() => undefined);
}
