import { addDays, addMonths, endOfMonth, format, getDaysInMonth, parse, startOfMonth } from "date-fns";

import type { ReminderItem } from "../../../services/apiReminders";
import type { OperationTemplate, TemplateSuggestion, TemplateInput } from "../../../services/apiTemplates";
import type { Account } from "../../../types";
import { emptyTemplate } from "../Templates/templates";

// Майбутні платежі без розмітки: з регулярних шаблонів і нагадувань із датою
// рахуємо кожен строк наперед.

const DAY = "yyyy-MM-dd";
const MONTH_STEP: Record<string, number> = { month: 1, quarter: 3, year: 12 };
/** Прострочений щотижневий платіж не має рахувати роки назад. */
const MAX_STEPS = 400;
/** На скільки місяців уперед можна гортати. */
export const MONTHS_AHEAD = 12;

/** out — піде з рахунків, in — прийде, move — між своїми рахунками, date — лише строк. */
export type PlannedKind = "out" | "in" | "move" | "date";

export interface Planned {
  key: string;
  day: string;
  title: string;
  kind: PlannedKind;
  /** 0 — суми не знаємо. */
  amount: number;
  currency: string;
  /** Найближчий строк: його можна записати чи пропустити. */
  nearest: boolean;
  template?: OperationTemplate;
  reminder?: ReminderItem;
}

export const toDay = (date: Date) => format(date, DAY);
export const toDate = (day: string) => parse(day, DAY, new Date());

/** Строки від найближчого до `until` включно. */
export function dueDays(first: string, repeat: string | undefined, anchor: number | undefined, until: string): string[] {
  const start = toDate(first);
  if (Number.isNaN(start.getTime())) return [];
  const step = MONTH_STEP[repeat ?? ""];
  const days: string[] = [];
  for (let n = 0; n < MAX_STEPS; n++) {
    let date = start;
    if (n > 0 && repeat === "week") date = addDays(start, 7 * n);
    else if (n > 0 && step) {
      const month = addMonths(startOfMonth(start), step * n);
      date = addDays(month, Math.min(anchor || start.getDate(), getDaysInMonth(month)) - 1);
    } else if (n > 0) break;
    const day = toDay(date);
    if (day > until) break;
    days.push(day);
  }
  return days;
}

const KIND: Record<string, PlannedKind> = { income: "in", loan_repay: "in", debt_take: "in", transfer: "move" };

/** Нагадування, які належать до грошей і справ. Гарантії й показники лишаються в «Нагадуваннях». */
const REMINDERS = new Set(["custom", "insurance", "service", "credit"]);

export function plannedUntil(templates: OperationTemplate[], reminders: ReminderItem[], accounts: Pick<Account, "id" | "currency">[], currency: string, today: string, until: string): Planned[] {
  const list: Planned[] = [];
  const add = (days: string[], make: (day: string, nearest: boolean) => Planned) =>
    // Прострочений строк один, найперший: пропущені тижні окремими боргами не показуємо.
    days.forEach((day, n) => (n === 0 || day > today) && list.push(make(day, n === 0)));

  for (const t of templates) {
    if (!t.repeat || !t.next_date) continue;
    add(dueDays(t.next_date, t.repeat, t.anchor_day, t.end_date && t.end_date < until ? t.end_date : until), (day, nearest) => ({
      key: `${t.id}:${day}`,
      day,
      title: t.title,
      kind: KIND[t.type] ?? "out",
      amount: t.amount,
      currency: accounts.find((a) => a.id === t.account_id)?.currency ?? currency,
      nearest,
      template: t,
    }));
  }
  for (const r of reminders) {
    if (!r.date || !REMINDERS.has(r.kind)) continue;
    add(dueDays(r.date, r.id ? r.repeat : "", r.anchor_day, until), (day, nearest) => ({ key: `${r.key}:${day}`, day, title: r.title, kind: "date", amount: 0, currency, nearest, reminder: r }));
  }
  return list.sort((a, b) => a.day.localeCompare(b.day) || b.amount - a.amount || a.title.localeCompare(b.title, "uk"));
}

export interface PlannedTotals {
  out: number;
  in: number;
  /** Скільки платежів у суму не ввійшли: суми або курсу немає. */
  unknown: number;
}

export function plannedTotals(list: Planned[], convert: (amount: number, from: string, to: string) => number | undefined, currency: string): PlannedTotals {
  const totals: PlannedTotals = { out: 0, in: 0, unknown: 0 };
  for (const p of list) {
    if (p.kind !== "out" && p.kind !== "in") continue;
    const amount = p.amount > 0 ? convert(p.amount, p.currency, currency) : undefined;
    if (amount === undefined) totals.unknown += p.kind === "out" ? 1 : 0;
    else totals[p.kind] += amount;
  }
  return totals;
}

/** Поточний місяць показує й прострочене: заплатити його все одно треба. */
export const inMonthOf = (list: Planned[], month: string, today: string) =>
  list.filter((p) => (p.day < today ? month === today.slice(0, 7) : p.day.startsWith(month)));

export const monthEnd = (month: string) => toDay(endOfMonth(toDate(`${month}-01`)));
export const shiftMonth = (month: string, by: number) => format(addMonths(toDate(`${month}-01`), by), "yyyy-MM");

/** Тижні місяця з понеділка; порожні клітинки — null. */
export function monthCells(month: string): (string | null)[] {
  const first = toDate(`${month}-01`);
  const lead = (first.getDay() + 6) % 7;
  const days = Array.from({ length: getDaysInMonth(first) }, (_, n) => toDay(addDays(first, n)));
  const cells = [...Array<null>(lead).fill(null), ...days];
  return [...cells, ...Array<null>((7 - (cells.length % 7)) % 7).fill(null)];
}

export const templateFromSuggestion = (s: TemplateSuggestion): TemplateInput => ({
  ...emptyTemplate(),
  title: s.title,
  account_id: s.account_id,
  category_id: s.category_id,
  counterparty_id: s.counterparty_id,
  amount: s.amount,
  repeat: s.repeat,
  next_date: s.next_date,
  lead_days: 1,
});
