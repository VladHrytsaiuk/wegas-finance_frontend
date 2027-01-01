import { useQueries, useQuery } from "@tanstack/react-query";
import { endOfMonth, startOfMonth, subMonths } from "date-fns";

import { getBudgetDayApi, getBudgetsApi } from "../../services/apiBudgets";
import { getCategoriesApi } from "../../services/apiCategories";
import { statsService } from "../../services/apiStats";
import type { Category } from "../../types";
import { budgetBranch, budgetMonth } from "../../views/mobile/Budgets/budgets";
import { useMoneyScope } from "../useMoneyScope";

/** Ліміти за нинішній місяць чи рік: сімейні або особисті, залежно від «Сімʼя / Моє». */
export function useBudgets() {
  const { isMine } = useMoneyScope();
  const now = new Date();
  // Період рахує сервер; межі потрібні лише старому серверу.
  const from = startOfMonth(now).getTime();
  const to = endOfMonth(now).getTime();
  const query = useQuery({
    // Під "stats": будь-яка зміна операцій оновлює статистику, отже й ліміти.
    queryKey: ["stats", "budgets", isMine, from],
    queryFn: () => getBudgetsApi({ from, to, personal: isMine }),
  });
  return { budgets: query.data ?? [], isLoading: query.isLoading, isSuccess: query.isSuccess, isMine };
}

/** Число, з якого починається бюджетний місяць. supported: сервер уже вміє нові ліміти. */
export function useBudgetDay() {
  const { data, isSuccess } = useQuery({ queryKey: ["stats", "budgets", "day"], queryFn: getBudgetDayApi, staleTime: 60_000, retry: false });
  return { startDay: data ?? 1, supported: isSuccess };
}

export function useCategories() {
  const { data = [] } = useQuery({ queryKey: ["categories"], queryFn: getCategoriesApi });
  return data as Category[];
}

const MONTHS = 3;

/** Витрати категорій (з підкатегоріями) за три попередні місяці, новіші спершу. */
export function usePastMonths(categoryIds: string[], currency: string, categories: Category[]) {
  // Ліміти бувають сімейні або свої: гроші іншої людини тут ні до чого.
  const { isMine, owner: scopeOwner } = useMoneyScope();
  const owner = isMine ? scopeOwner : undefined;
  const { startDay } = useBudgetDay();
  const current = budgetMonth(startDay, new Date()).from;
  const branch = new Set(budgetBranch(categories, categoryIds));
  return useQueries({
    queries: Array.from({ length: MONTHS }, (_, i) => {
      const { from, to } = budgetMonth(startDay, subMonths(current, i + 1));
      return {
        // Той самий запит, що й у «Статистиці».
        queryKey: ["stats", "mobile-top", "expense", "category", from, to, "", owner ?? "", currency],
        queryFn: () => statsService.getTopStats("expense", "category", { from, to, accountIds: [], currency, owner }, 0),
        enabled: categoryIds.length > 0,
      };
    }),
    combine: (results) => {
      const months = results.map((r, i) => ({
        month: subMonths(current, i + 1).getTime(),
        total: (r.data ?? []).reduce((sum, row) => sum + (row.id && branch.has(row.id) ? row.total : 0), 0),
        // Місяць, коли обліку ще не вели, середнього не занижує.
        hasData: (r.data ?? []).length > 0,
      }));
      const counted = months.filter((m) => m.hasData);
      return {
        months: counted,
        average: counted.length ? Math.round(counted.reduce((sum, m) => sum + m.total, 0) / counted.length) : 0,
      };
    },
  });
}
