import type { Budget } from "../../../services/apiBudgets";
import type { Category } from "../../../types";

// Логіка бюджетів без розмітки: рівні, підсумок, гілка категорії.

/** 0 — спокійно, 1 — витрачено 80 % і більше, 2 — ліміт перевищено. */
export type BudgetLevel = 0 | 1 | 2;

const NEAR = 0.8;

export const budgetLevel = ({ spent, amount }: Pick<Budget, "spent" | "amount">): BudgetLevel =>
  spent > amount ? 2 : spent >= amount * NEAR ? 1 : 0;

export const LEVEL_COLOR = ["var(--m-accent)", "var(--m-warn)", "var(--m-danger)"] as const;

export const budgetPercent = ({ spent, amount }: Pick<Budget, "spent" | "amount">) =>
  amount > 0 ? (spent / amount) * 100 : 0;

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

/**
 * Підсумок місяця. Ліміт підкатегорії вже входить у ліміт батьківської, тож
 * удруге не додається. Різні валюти не складаються — тоді підсумку немає.
 */
export function budgetTotals(budgets: Budget[], categories: Pick<Category, "id" | "parent_id">[]) {
  if (budgets.length === 0 || budgets.some((b) => b.currency !== budgets[0].currency)) return null;
  const parents = new Map(categories.map((c) => [c.id, c.parent_id]));
  const limited = new Set(budgets.map((b) => b.category_id));
  const isInside = (id: string) => {
    const seen = new Set<string>();
    for (let up = parents.get(id); up && !seen.has(up); up = parents.get(up)) {
      if (limited.has(up)) return true;
      seen.add(up);
    }
    return false;
  };
  const top = budgets.filter((b) => !isInside(b.category_id));
  return {
    amount: top.reduce((sum, b) => sum + b.amount, 0),
    spent: top.reduce((sum, b) => sum + b.spent, 0),
    currency: budgets[0].currency,
  };
}

/** Скільки днів місяця лишилось разом із сьогоднішнім. */
export const daysLeftInMonth = (now = new Date()) =>
  new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate() + 1;

/** Середнє, заокруглене вгору до зручного числа: 4 183 ₴ → 4 200 ₴. */
export function roundedLimit(minor: number) {
  const step = minor >= 100_000 ? 10_000 : 1_000;
  return Math.ceil(minor / step) * step;
}
