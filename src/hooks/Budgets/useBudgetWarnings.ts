import { useEffect } from "react";
import toast from "react-hot-toast";

import { categoryLabel } from "../../mobile/categoryLabel";
import { formatMoney } from "../../utils/helpers";
import { budgetLevel, type BudgetLevel } from "../../views/mobile/Budgets/budgets";
import { useUserRole } from "../useUserRole";
import { useBudgets, useCategories } from "./useBudgets";

// Попереджає один раз, коли ліміт добігає кінця, і ще раз, коли його
// перевищено: після введеної операції чи після операції з банку.

interface Seen {
  month: number;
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
  const { budgets, from } = useBudgets();
  const categories = useCategories();

  useEffect(() => {
    if (!user?.id || budgets.length === 0 || categories.length === 0) return;
    const key = `budget_levels:${user.id}`;
    const seen = read(key);
    const isNewMonth = seen?.month !== from;
    const levels: Seen["levels"] = isNewMonth ? {} : { ...seen?.levels };

    for (const budget of budgets) {
      const level = budgetLevel(budget);
      const known = seen?.levels[budget.id];
      levels[budget.id] = level;
      // Щойно створений ліміт людина й так бачить; у новому місяці відлік з нуля.
      if (known === undefined || level <= (isNewMonth ? 0 : known)) continue;
      const name = categoryLabel(categories, budget.category_id) ?? "Категорія";
      const rest = formatMoney(Math.abs(budget.amount - budget.spent), budget.currency, "uk", false);
      toast(level === 2 ? `«${name}»: ліміт перевищено на ${rest}` : `«${name}»: до ліміту лишилось ${rest}`, {
        id: `budget-${budget.id}`,
        duration: 6000,
      });
    }
    localStorage.setItem(key, JSON.stringify({ month: from, levels } satisfies Seen));
  }, [user?.id, budgets, categories, from]);
}
