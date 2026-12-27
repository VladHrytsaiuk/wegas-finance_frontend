import { isAxiosError } from "axios";

import type { TransactionListItem } from "../hooks/Transactions/useTransactionItem";
import api from "./Axios";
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

/** null: сервер ще старий і порад не рахує. */
async function known<T>(path: string, owner?: string): Promise<T | null> {
  try {
    const { data } = await api.get<T>(path, { params: { owner } });
    return data;
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 404) return null;
    throw error;
  }
}

export const getHasykTipsApi = (owner?: string) => known<HasykServerTip[]>("/hasyk/tips", owner);
export const getHasykWeekApi = (owner?: string) => known<HasykWeek>("/hasyk/week", owner);
