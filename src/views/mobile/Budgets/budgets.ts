import { differenceInCalendarDays, format } from "date-fns";
import { uk } from "date-fns/locale";

import { categoryLabel } from "../../../mobile/categoryLabel";
import type { Budget } from "../../../services/apiBudgets";
import type { Category } from "../../../types";

// Логіка бюджетів без розмітки: рівні, підсумок, гілка категорії.

/** 0 — спокійно, 1 — витрачено 80 % і більше, 2 — ліміт перевищено. */
export type BudgetLevel = 0 | 1 | 2;

const NEAR = 0.8;

export const budgetLevel = ({ spent, limit }: Pick<Budget, "spent" | "limit">): BudgetLevel =>
  spent > limit ? 2 : spent >= limit * NEAR ? 1 : 0;

export const LEVEL_COLOR = ["var(--m-accent)", "var(--m-warn)", "var(--m-danger)"] as const;

export const budgetPercent = ({ spent, limit }: Pick<Budget, "spent" | "limit">) =>
  limit > 0 ? (spent / limit) * 100 : 0;

/** Найповніші зверху: на них треба дивитись першими. */
export const byFullness = (budgets: Budget[]) => [...budgets].sort((a, b) => budgetPercent(b) - budgetPercent(a));

/** Категорія й усе, що під нею. */
export function categoryBranch(categories: Pick<Category, "id" | "parent_id">[], id: string): string[] {
  const branch = [id];
  for (let i = 0; i < branch.length; i++) {
    for (const c of categories) if (c.parent_id === branch[i] && !branch.includes(c.id)) branch.push(c.id);
  }
  return branch;
}

/** Те саме для кількох категорій, без повторів. */
export const budgetBranch = (categories: Pick<Category, "id" | "parent_id">[], ids: string[]) => [
  ...new Set(ids.flatMap((id) => categoryBranch(categories, id))),
];

/** Без підкатегорій, чий розділ теж вибрано: він їх уже містить. */
export function topmost(categories: Pick<Category, "id" | "parent_id">[], ids: string[]) {
  return ids.filter((id) => !ids.some((other) => other !== id && categoryBranch(categories, other).includes(id)));
}

/** Назви категорій одним рядком: «Кафе, Таксі та інше». */
export function categoriesLabel(categories: Category[], ids: string[]) {
  const names = ids.map((id) => categoryLabel(categories, id)).filter(Boolean);
  return names.slice(0, 2).join(", ") + (names.length > 2 ? " та інше" : "");
}

export const budgetName = (categories: Category[], budget: Pick<Budget, "name" | "category_ids">) =>
  budget.name || categoriesLabel(categories, budget.category_ids) || "Категорія";

export const sameSet = (a: string[], b: string[]) => a.length === b.length && a.every((id) => b.includes(id));

/**
 * Підсумок місяця; річні ліміти окремо. Ліміт підкатегорії вже входить у ліміт
 * батьківської, тож удруге не додається. Коли валюти різні або два ліміти ділять
 * лише частину категорій, чесної суми немає — тоді немає й підсумку.
 */
export function budgetTotals(all: Budget[], categories: Pick<Category, "id" | "parent_id">[]) {
  const budgets = all.filter((b) => b.period === "month");
  if (budgets.length === 0 || budgets.some((b) => b.currency !== budgets[0].currency)) return null;
  const covered = new Set<string>();
  const totals = { limit: 0, spent: 0, currency: budgets[0].currency };
  const wide = budgets.map((b) => ({ b, branch: budgetBranch(categories, b.category_ids) })).sort((x, y) => y.branch.length - x.branch.length);
  for (const { b, branch } of wide) {
    const known = branch.filter((id) => covered.has(id)).length;
    if (known === branch.length) continue;
    if (known > 0) return null;
    branch.forEach((id) => covered.add(id));
    totals.limit += b.limit;
    totals.spent += b.spent;
  }
  return totals;
}

/** Бюджетний місяць, у який входить дата: від дня зарплати до дня перед наступною. */
export function budgetMonth(startDay: number, date: Date) {
  const shift = date.getDate() < startDay ? -1 : 0;
  const start = new Date(date.getFullYear(), date.getMonth() + shift, startDay);
  const next = new Date(start.getFullYear(), start.getMonth() + 1, startDay);
  return { from: start.getTime(), to: next.getTime() - 1 };
}

/** «грудень 2026» або «10 грудня – 9 січня». */
export function monthTitle(startDay: number, date = new Date()) {
  if (startDay === 1) return format(date, "LLLL yyyy", { locale: uk });
  const { from, to } = budgetMonth(startDay, date);
  return `${format(from, "d MMMM", { locale: uk })} – ${format(to, "d MMMM", { locale: uk })}`;
}

/** Скільки днів періоду лишилось разом із сьогоднішнім. */
export const daysLeft = (to: number, now = new Date()) => Math.max(differenceInCalendarDays(to, now) + 1, 1);

/** Середнє, заокруглене вгору до зручного числа: 4 183 ₴ → 4 200 ₴. */
export function roundedLimit(minor: number) {
  const step = minor >= 100_000 ? 10_000 : 1_000;
  return Math.ceil(minor / step) * step;
}
