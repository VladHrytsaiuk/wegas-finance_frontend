import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { differenceInCalendarDays, differenceInCalendarMonths, endOfMonth, format, getDayOfYear } from "date-fns";
import { uk } from "date-fns/locale";

import type { HasykPose } from "../../../mobile/ui/Hasyk";
import { inMonthName } from "../../../mobile/months";
import { plural } from "../../../mobile/plural";
import type { TransactionListItem } from "../../../hooks/Transactions/useTransactionItem";
import { getHasykTipsApi } from "../../../services/apiHasyk";
import { statsService, type TopStat } from "../../../services/apiStats";
import { formatMoney } from "../../../utils/helpers";
import { balanceText, useAmountsHidden } from "../../../utils/privacy";
import { budgetLevel, byFullness } from "../Budgets/budgets";
import { wasCelebrated } from "../Goals/celebrated";
import { goalStats } from "../Goals/goals";
import { buildRows } from "../Statistics/statistics";
import { weekKey } from "../Week/week";
import { hideTip, useHiddenTips } from "./hiddenTips";
import { serverTip } from "./serverTips";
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
  /** «Звідки це?»: як пораховано, цифри й самі операції. */
  why?: HasykWhy;
}

export interface HasykWhy {
  text: string;
  facts: [string, string][];
  operations?: TransactionListItem[];
}

type Data = ReturnType<typeof useMobileOverview>;

/** На початку місяця зарплата й перші покупки порівняння ще не дають. */
const COMPARE_FROM_DAY = 5;
const SAVE_FROM_DAY = 10;
const SAVE_RATIO = 1.75;
/** Раніше темп цілі ще випадковий, а надто далекий строк нічого не підкаже. */
const GOAL_FROM_DAYS = 30;
const GOAL_MAX_MONTHS = 36;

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
  const hidden = useHiddenTips();
  const amountsHidden = useAmountsHidden();
  const { currency, language, owner, person, monthExpense, monthIncome, prevMonthExpense, monthFrom, prevMonthFrom, prevMonthEnd } = data;
  const money = (minor: number, cur = currency) => formatMoney(minor, cur, language, false);

  // Під "stats": нова операція оновлює й поради. Старий сервер їх не знає, тоді null.
  const { data: counted, isFetched } = useQuery({
    queryKey: ["stats", "hasyk", "tips", owner ?? "", currency],
    queryFn: () => getHasykTipsApi(owner),
    enabled: data.monthReady,
    staleTime: 0,
  });

  const { urgent, rest } = useMemo(() => {
    const today = new Date();
    const month = format(today, "yyyy-MM");
    const tips: HasykTip[] = [];
    const urgent: HasykTip[] = [];
    const fromServer = (kind: string) =>
      (counted ?? []).filter((t) => t.kind === kind).map((t) => serverTip(t, money, (minor, cur) => balanceText(money(minor, cur))));
    // Цілі й ліміти сімейні: поруч із грішми однієї людини вони збивали б.
    const goals = person ? [] : data.goals;

    const reached = goals.find((g) => g.status === "active" && goalStats(g).isCompleted && !wasCelebrated(g.id));
    urgent.push(...fromServer("payment"));
    if (reached) {
      urgent.push({ key: `goal-${reached.id}`, pose: "tsil", title: `«${reached.name}»: зібрали!`, text: `${balanceText(money(reached.target_amount, reached.currency))} уже на місці.`, action: "Подивитись", to: `/goals/${reached.id}`, state: { party: true } });
    }

    const week = weekKey(today);
    if (week && counted && !data.isNew && !data.noOperations) {
      urgent.push({ key: week, pose: "tyzhden", title: "Підсумок тижня готовий", text: "Куди пішло найбільше, що вийшло краще й що попереду.", action: "Подивитись", to: "/week" });
    }

    const [tight] = byFullness(data.budgets).filter((b) => budgetLevel(b) > 0);
    if (tight) {
      const name = data.categories.find((c) => c.id === tight.category_id)?.name ?? "Ліміт";
      const left = tight.amount - tight.spent;
      urgent.push({
        key: `budget-${month}-${tight.id}-${budgetLevel(tight)}`,
        pose: "biudzhet",
        title: left >= 0 ? `«${name}»: лишилось ${money(left, tight.currency)}` : `«${name}»: на ${money(-left, tight.currency)} більше ліміту`,
        text: `Ліміт на місяць ${money(tight.amount, tight.currency)}.`,
        action: "До бюджетів",
        to: "/budgets",
        why: {
          text: "Порівняв витрати цього місяця в категорії з її лімітом.",
          facts: [["Ліміт на місяць", money(tight.amount, tight.currency)], ["Витрачено", money(tight.spent, tight.currency)]],
        },
      });
    }

    for (const kind of ["pace", "unusual", "subscription", "price"]) tips.push(...fromServer(kind));

    // Темп той самий, що на екрані цілі: зібране поділене на дні від старту.
    const slow = goals
      .filter((g) => g.status === "active")
      .map((goal) => ({ goal, stats: goalStats(goal, today), age: differenceInCalendarDays(today, new Date(goal.date_start || goal.created_at)) }))
      .filter((x) => !x.stats.isCompleted && x.stats.forecastDate && x.age >= GOAL_FROM_DAYS && differenceInCalendarMonths(x.stats.forecastDate, today) <= GOAL_MAX_MONTHS)
      .sort((a, b) => a.stats.forecastDate!.getTime() - b.stats.forecastDate!.getTime())[0];
    if (slow) {
      const { goal, stats, age } = slow;
      const at = stats.forecastDate!;
      const when = `${inMonthName(at.getMonth())}${at.getFullYear() === today.getFullYear() ? "" : ` ${at.getFullYear()}`}`;
      const perMonth = balanceText(money(Math.round((goal.current_amount / age) * 30), goal.currency));
      const late = stats.forecastStatus === "behind" && !stats.isOverdue;
      const left = balanceText(money(stats.remaining, goal.currency));
      tips.push({
        key: `goalpace-${month}-${goal.id}`,
        pose: "doroha-do-tsili",
        title: `«${goal.name}»: із таким темпом буде ${when}`,
        text: late
          ? `Щоб встигнути до ${format(new Date(goal.date_deadline!), "d MMMM", { locale: uk })}, треба по ${balanceText(money(Math.min(stats.remaining, stats.dailyNeeded * 30), goal.currency))} на місяць.`
          : `Виходить по ${perMonth} на місяць, лишилося ${left}.`,
        action: "До цілі",
        to: `/goals/${goal.id}`,
        why: {
          text: "Поділив зібране на час від старту цілі. Такий самий прогноз стоїть на її екрані.",
          facts: [["Зібрано", balanceText(money(goal.current_amount, goal.currency))], ["Лишилося", left], ["У середньому на місяць", perMonth]],
        },
      });
    }

    const ratio = monthExpense > 0 ? monthIncome / monthExpense : 0;
    if (!person && data.goal && ratio >= SAVE_RATIO && today.getDate() >= SAVE_FROM_DAY) {
      tips.push({ key: `save-${month}`, pose: "moneta", title: `Доходи обігнали витрати ${timesText(ratio)}`, text: `Відкладемо на «${data.goal.name}»?`, action: "Відкласти", to: `/goals/${data.goal.id}`, state: { topUp: true },
        why: { text: "Порівняв доходи й витрати цього місяця.", facts: [["Доходи", money(monthIncome)], ["Витрати", money(monthExpense)]] } });
    }

    const diff = monthExpense - prevMonthExpense;
    if (prevMonthExpense > 0 && Math.abs(diff) >= 100 && today.getDate() >= COMPARE_FROM_DAY) {
      tips.push({
        key: `compare-${month}`,
        pose: diff > 0 ? "statystyka" : "rekord",
        title: `Витратили на ${money(Math.abs(diff))} ${diff > 0 ? "більше" : "менше"}, ніж за 1–${format(prevMonthEnd, "d MMMM", { locale: uk })}`,
        action: "Показати",
        to: "/statistics?period=month",
        why: {
          text: "Порівняв витрати цього місяця з тими самими днями минулого.",
          facts: [["Цього місяця", money(monthExpense)], ["Минулого, за ті самі дні", money(prevMonthExpense)]],
        },
      });
    }
    return { urgent, rest: tips };
    // money залежить лише від currency і language
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [counted, data.isNew, data.noOperations, data.goals, data.budgets, data.categories, data.goal, person, monthExpense, monthIncome, prevMonthExpense, prevMonthEnd, currency, language, amountsHidden]);

  // Нагальне завжди перше, решта чергується щодня: одна й та сама порада набридає.
  const open = (list: HasykTip[]) => list.filter((t) => !hidden.includes(t.key));
  const others = open(rest);
  const first = data.monthReady && isFetched ? (open(urgent)[0] ?? others[getDayOfYear(new Date()) % others.length]) : undefined;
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

  const hide = () => first && hideTip(first.key);
  return { tip, hide };
}
