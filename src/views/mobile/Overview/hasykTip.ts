import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { endOfMonth, format } from "date-fns";
import { uk } from "date-fns/locale";

import type { HasykPose } from "../../../mobile/ui/Hasyk";
import { plural } from "../../../mobile/plural";
import { statsService, type TopStat } from "../../../services/apiStats";
import { formatMoney } from "../../../utils/helpers";
import { balanceText, useAmountsHidden } from "../../../utils/privacy";
import { budgetLevel, byFullness } from "../Budgets/budgets";
import { wasCelebrated } from "../Goals/celebrated";
import { goalStats } from "../Goals/goals";
import { buildRows } from "../Statistics/statistics";
import type { useMobileOverview } from "./useMobileOverview";

// Одна порада від Гасика в Огляді: найважливіше з того, що видно з цифр. Нічого
// не вигадує: кожне речення — підрахунок, який можна перевірити на екрані за ним.

export interface HasykTip {
  key: string;
  pose: HasykPose;
  title: string;
  text?: string;
  action: string;
  to: string;
  /** Що одразу відкрити на екрані цілі: поповнення чи свято. */
  state?: { topUp?: boolean; party?: boolean };
}

type Data = ReturnType<typeof useMobileOverview>;

/** На початку місяця зарплата й перші покупки порівняння ще не дають. */
const COMPARE_FROM_DAY = 5;
const SAVE_FROM_DAY = 10;
const SAVE_RATIO = 1.75;
const STORAGE = "hasyk_tips_hidden";

function readHidden(): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE) ?? "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

/** «Доходи обігнали витрати майже втричі»: словом, як сказала б людина. */
export function timesText(ratio: number) {
  if (ratio >= 3.75) {
    const n = Math.floor(ratio + 0.25);
    return `${ratio < n ? "майже " : ""}у ${n} ${plural(n, "раз", "рази", "разів")}`;
  }
  const steps: [number, string][] = [
    [3.25, "більш ніж утричі"],
    [3, "втричі"],
    [2.75, "майже втричі"],
    [2.25, "більш ніж удвічі"],
    [2, "вдвічі"],
  ];
  return steps.find(([from]) => ratio >= from)?.[1] ?? "майже вдвічі";
}

/** Стаття, яка найбільше додала до витрат проти тих самих днів минулого місяця. */
export function biggestGrowth(now: TopStat[], before: TopStat[]) {
  const past = new Map(before.map((r) => [r.id || r.name, r.total]));
  return now
    .map((row) => ({ row, grew: row.total - (past.get(row.id || row.name) ?? 0) }))
    .filter((x) => x.grew > 0)
    .sort((a, b) => b.grew - a.grew)[0];
}

export function useHasykTip(data: Data) {
  const [hidden, setHidden] = useState(readHidden);
  const amountsHidden = useAmountsHidden();
  const { currency, language, owner, person, monthExpense, monthIncome, prevMonthExpense, monthFrom, prevMonthFrom, prevMonthEnd } = data;
  const money = (minor: number, cur = currency) => formatMoney(minor, cur, language, false);

  const candidates = useMemo<HasykTip[]>(() => {
    const today = new Date();
    const month = format(today, "yyyy-MM");
    const tips: HasykTip[] = [];
    // Цілі й ліміти сімейні: поруч із грішми однієї людини вони збивали б.
    const goals = person ? [] : data.goals;

    const reached = goals.find((g) => g.status === "active" && goalStats(g).isCompleted && !wasCelebrated(g.id));
    if (reached) {
      tips.push({ key: `goal-${reached.id}`, pose: "tsil", title: `«${reached.name}»: зібрали!`, text: `${balanceText(money(reached.target_amount, reached.currency))} уже на місці.`, action: "Подивитись", to: `/goals/${reached.id}`, state: { party: true } });
    }

    const [tight] = byFullness(data.budgets).filter((b) => budgetLevel(b) > 0);
    if (tight) {
      const name = data.categories.find((c) => c.id === tight.category_id)?.name ?? "Ліміт";
      const left = tight.amount - tight.spent;
      tips.push({
        key: `budget-${month}-${tight.id}-${budgetLevel(tight)}`,
        pose: "biudzhet",
        title: left >= 0 ? `«${name}»: лишилось ${money(left, tight.currency)}` : `«${name}»: на ${money(-left, tight.currency)} більше ліміту`,
        text: `Ліміт на місяць ${money(tight.amount, tight.currency)}.`,
        action: "До бюджетів",
        to: "/budgets",
      });
    }

    const ratio = monthExpense > 0 ? monthIncome / monthExpense : 0;
    if (!person && data.goal && ratio >= SAVE_RATIO && today.getDate() >= SAVE_FROM_DAY) {
      tips.push({ key: `save-${month}`, pose: "moneta", title: `Доходи обігнали витрати ${timesText(ratio)}`, text: `Відкладемо на «${data.goal.name}»?`, action: "Відкласти", to: `/goals/${data.goal.id}`, state: { topUp: true } });
    }

    const diff = monthExpense - prevMonthExpense;
    if (prevMonthExpense > 0 && Math.abs(diff) >= 100 && today.getDate() >= COMPARE_FROM_DAY) {
      tips.push({
        key: `compare-${month}`,
        pose: diff > 0 ? "statystyka" : "rekord",
        title: `Витратили на ${money(Math.abs(diff))} ${diff > 0 ? "більше" : "менше"}, ніж за 1–${format(prevMonthEnd, "d MMMM", { locale: uk })}`,
        action: "Показати",
        to: "/statistics?period=month",
      });
    }
    return tips;
    // money залежить лише від currency і language
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.goals, data.budgets, data.categories, data.goal, person, monthExpense, monthIncome, prevMonthExpense, prevMonthEnd, currency, language, amountsHidden]);

  const first = data.monthReady ? candidates.find((t) => !hidden.includes(t.key)) : undefined;
  const explains = !!first?.key.startsWith("compare-") && monthExpense > prevMonthExpense;

  // Той самий запит, що й у «Статистиці» та бюджетах: зайвого разу не питаємо.
  const top = (from: number, to: number) => ({
    queryKey: ["stats", "mobile-top", "expense", "category", from, to, "", owner ?? "", currency],
    queryFn: () => statsService.getTopStats("expense", "category", { from, to, accountIds: [], currency, owner }, 0),
    enabled: explains,
  });
  const { data: now } = useQuery(top(monthFrom, endOfMonth(monthFrom).getTime()));
  const { data: before } = useQuery(top(prevMonthFrom, prevMonthEnd));

  let tip = first;
  if (first && explains && now && before) {
    const growth = biggestGrowth(now, before);
    if (growth) {
      const name = buildRows("category", [growth.row], data.categories, []).rows[0]?.name ?? growth.row.name;
      tip = { ...first, text: `Найбільше додала категорія «${name}»: ${money(growth.grew)}.` };
    }
  }

  const hide = () => {
    if (!first) return;
    const next = [...hidden, first.key].slice(-40);
    setHidden(next);
    localStorage.setItem(STORAGE, JSON.stringify(next));
  };
  return { tip, hide };
}
