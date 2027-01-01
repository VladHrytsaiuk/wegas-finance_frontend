import { useEffect } from "react";
import toast from "react-hot-toast";

import { formatMoney } from "../../utils/helpers";
import { budgetLevel, budgetName, type BudgetLevel } from "../../views/mobile/Budgets/budgets";
import { useUserRole } from "../useUserRole";
import { useBudgets, useCategories } from "./useBudgets";

// Попереджає один раз, коли ліміт добігає кінця, і ще раз, коли його
// перевищено: після введеної операції чи після операції з банку.

interface Seen {
  /** Початок періоду, за який записано рівень. */
  periods?: Record<string, number>;
  /** Те саме в записах, зроблених до появи річних лімітів. */
  month?: number;
  levels: Record<string, BudgetLevel>;
}

const read = (key: string): Seen | null => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") as Seen | null;
  } catch {
    return null;
  }
};

export function useBudgetWarnings() {
  const { user } = useUserRole();
  const { budgets } = useBudgets();
  const categories = useCategories();

  useEffect(() => {
    if (!user?.id || budgets.length === 0 || categories.length === 0) return;
    const key = `budget_levels:${user.id}`;
    const seen = read(key);
    const levels: Seen["levels"] = { ...seen?.levels };
    const periods: Record<string, number> = { ...seen?.periods };

    for (const budget of budgets) {
      const level = budgetLevel(budget);
      const known = seen?.levels[budget.id];
      const isNewPeriod = (seen?.periods?.[budget.id] ?? seen?.month) !== budget.from;
      levels[budget.id] = level;
      periods[budget.id] = budget.from;
      // Щойно створений ліміт людина й так бачить; у новому періоді відлік з нуля.
      if (known === undefined || level <= (isNewPeriod ? 0 : known)) continue;
      const name = budgetName(categories, budget);
      const rest = formatMoney(Math.abs(budget.limit - budget.spent), budget.currency, "uk", false);
      toast(level === 2 ? `«${name}»: ліміт перевищено на ${rest}` : `«${name}»: до ліміту лишилось ${rest}`, {
        id: `budget-${budget.id}`,
        duration: 6000,
      });
    }
    localStorage.setItem(key, JSON.stringify({ periods, levels, month: seen?.month } satisfies Seen));
  }, [user?.id, budgets, categories]);
}
