import { isAxiosError } from "axios";

import type { TransactionListItem } from "../hooks/Transactions/useTransactionItem";
import api from "./Axios";
import type { LargestRow } from "./apiStats";
import type { TemplateRepeat } from "./apiTemplates";

export interface HasykLine {
  title: string;
  date: string;
  amount: number;
}

/**
 * Порада, порахована сервером. Що означають amount, usual і left, залежить від виду:
 * payment — до сплати й залишок рахунку; price — нова й звична ціна; pace — ліміт,
 * витрачене й скільки можна на день; unusual — цей і звичайний тиждень.
 */
export interface HasykServerTip {
  kind: "payment" | "subscription" | "price" | "pace" | "unusual";
  key: string;
  ref_id: string;
  name: string;
  place?: string;
  amount: number;
  usual: number;
  left: number;
  currency: string;
  date?: string;
  repeat?: TemplateRepeat;
  unit?: string;
  count?: number;
  lines?: HasykLine[];
  /** З чого пораховано. */
  operations: TransactionListItem[];
}

/** Рядок поради: товар у двох магазинах, підписка чи магазин із дрібними покупками. */
export interface AdviceLine {
  title: string;
  from?: string;
  to?: string;
  date?: string;
  repeat?: TemplateRepeat;
  unit?: string;
  count?: number;
  amount: number;
  usual: number;
  save: number;
}

/**
 * Порада про звички. amount, usual і count: over — ліміт і середні витрати; grown — на місяць
 * тепер і раніше, покупок за три місяці; small — разом за 30 днів, межа дрібної й скільки їх;
 * subscriptions — на рік; fees — за три місяці; loan — скільки внести. save — на місяць,
 * а в кредиту — на скільки менша переплата.
 */
export interface Advice {
  kind: "over" | "grown" | "cheaper" | "small" | "subscriptions" | "fees" | "loan";
  key: string;
  ref_id: string;
  name: string;
  amount: number;
  usual: number;
  save: number;
  currency: string;
  count?: number;
  count_usual?: number;
  from?: string;
  to?: string;
  /** На категорію вже є ліміт. */
  limited?: boolean;
  lines: AdviceLine[];
  operations: TransactionListItem[];
}

export interface HasykWeekCategory {
  id: string;
  name: string;
  total: number;
  /** Середній тиждень із восьми попередніх. */
  usual: number;
}

export interface HasykWeek {
  from: string;
  to: string;
  currency: string;
  total: number;
  previous: number;
  top: HasykWeekCategory[];
  better: HasykWeekCategory | null;
  saved: { goal_id: string; name: string; amount: number; currency: string }[];
  budgets_ok: number;
  budgets_total: number;
  ahead: { from: string; to: string; total: number; lines: HasykLine[] };
}

export interface HasykFlow {
  income: number;
  expense: number;
}

interface HasykPeriod extends HasykFlow {
  from: string;
  to: string;
  /** День першої операції; порожній — операцій немає. */
  first: string;
  /** Останній місяць чи рік, за який є підсумок. */
  latest: string;
  currency: string;
  /** Скільки було витрат. */
  count: number;
  /** null — порівнювати ще ні з чим. */
  previous: HasykFlow | null;
  /** usual — попередній місяць чи рік. */
  top: HasykWeekCategory[];
  /** total — у валюті підсумку, part — у валюті операції. */
  largest: (LargestRow & { total: number }) | null;
  saved: HasykWeek["saved"];
}

export interface HasykMonth extends HasykPeriod {
  /** usual — середнє за два-три попередні місяці. */
  more: HasykWeekCategory | null;
  less: HasykWeekCategory | null;
  budgets_ok: number;
  budgets_total: number;
  /** Лише для останнього місяця. */
  ahead: HasykWeek["ahead"] | null;
}

export interface HasykYear extends HasykPeriod {
  months: (HasykFlow & { month: string })[];
  /** Порожні, коли повних місяців замало. */
  dearest: string;
  cheapest: string;
  shops: { id: string; name: string; count: number; total: number }[];
  goals: { id: string; name: string }[];
  debts: { id: string; name: string }[];
}

/** Залишок на рахунках на 90 днів уперед. */
export interface HasykForecast {
  currency: string;
  start: number;
  /** Перший день — сьогодні; low і high — гірший і кращий місяць. */
  days: { date: string; low: number; mid: number; high: number }[];
  /** Регулярні платежі й доходи; витрати зі знаком мінус. */
  lines: HasykLine[];
  /** Звичне за 28 днів, крім регулярного. */
  usual_income: number;
  usual_expense: number;
  /** З якої історії пораховано звичне; 0 — її ще немає. */
  weeks: number;
}

/** null: сервер ще старий і порад не рахує. */
async function known<T>(path: string, owner?: string, span?: Record<string, string | undefined>): Promise<T | null> {
  try {
    const { data } = await api.get<T>(path, { params: { owner, ...span } });
    return data;
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 404) return null;
    throw error;
  }
}

export const getHasykTipsApi = (owner?: string) => known<HasykServerTip[]>("/hasyk/tips", owner);
export const getAdviceApi = (owner?: string) => known<Advice[]>("/hasyk/advice", owner);
export const getHasykWeekApi = (owner?: string) => known<HasykWeek>("/hasyk/week", owner);
/** Без місяця чи року — останній завершений. */
export const getHasykMonthApi = (owner?: string, month?: string) => known<HasykMonth>("/hasyk/month", owner, { month });
export const getHasykYearApi = (owner?: string, year?: string) => known<HasykYear>("/hasyk/year", owner, { year });
export const getHasykForecastApi = (owner?: string) => known<HasykForecast>("/hasyk/forecast", owner);
