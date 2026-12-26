import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { startOfMonth, endOfDay, endOfMonth, subMonths, min } from "date-fns";

import { useSettings } from "../../../context/SettingsContext";
import { useBudgets } from "../../../hooks/Budgets/useBudgets";
import { useReminders } from "../../../hooks/Reminders/useReminders";
import { useMoneyScope } from "../../../hooks/useMoneyScope";
import { statsService } from "../../../services/apiStats";
import { getAccountsApi } from "../../../services/apiAccounts";
import { getCategoriesApi } from "../../../services/apiCategories";
import { getCounterpartiesApi } from "../../../services/apiCounterparties";
import { getInboxPendingCountApi } from "../../../services/apiInbox";
import { getShoppingListsApi } from "../../../services/apiShopping";
import { getGoalsApi } from "../../../services/apiGoals";
import { getUsersApi } from "../../../services/apiUsers";
import { getMeters } from "../../../services/apiUtility";
import { plural } from "../../../mobile/plural";
import { formatMoney, sortTransactions } from "../../../utils/helpers";
import { balanceText, useAmountsHidden } from "../../../utils/privacy";
import { collapseTransfers } from "../../../mobile/transfers";
import type { Category } from "../../../types";
import type { TransactionListItem } from "../../../hooks/Transactions/useTransactionItem";
import type { ReminderKind } from "../../../services/apiReminders";
import type { Tint } from "../../../mobile/tokens";

const MAX_REMINDERS = 3;

export interface AttentionItem {
  key: string;
  title: string;
  subtitle: string;
  to: string;
  tint: Tint;
  icon: "inbox" | "owed" | "utility" | "debt" | { reminder: ReminderKind };
}

export function useMobileOverview(recentLimit = 5) {
  const { currency, language } = useSettings();
  const { owner, isMine, person } = useMoneyScope();
  const amountsHidden = useAmountsHidden();
  // У підсумках копійки лише заважають.
  const money = (amount: number, cur = currency) => formatMoney(amount, cur, language, false);

  const [monthFrom, monthTo] = useMemo(() => {
    const now = new Date();
    return [startOfMonth(now).getTime(), endOfDay(now).getTime()];
  }, []);

  // Минулий місяць за ті самі дні (до того ж числа), щоб порівняння було чесним.
  const [prevFrom, prevTo] = useMemo(() => {
    const now = new Date();
    const prev = subMonths(now, 1);
    return [startOfMonth(prev).getTime(), min([endOfDay(prev), endOfMonth(prev)]).getTime()];
  }, []);

  const balanceQuery = useQuery({
    queryKey: ["stats", "balance", owner ?? "", currency],
    queryFn: () => statsService.getDashboard({ from: 0, to: 0, accountIds: [], currency, owner }),
  });
  const monthQuery = useQuery({
    queryKey: ["stats", "month", monthFrom, owner ?? "", currency],
    queryFn: () =>
      statsService.getDashboard({ from: monthFrom, to: monthTo, accountIds: [], currency, owner }),
  });
  const prevMonthQuery = useQuery({
    queryKey: ["stats", "month", prevFrom, owner ?? "", currency],
    queryFn: () =>
      statsService.getDashboard({ from: prevFrom, to: prevTo, accountIds: [], currency, owner }),
  });
  const recentQuery = useQuery({
    queryKey: ["stats", "recent", "overview", owner ?? ""],
    queryFn: () => statsService.getRecent([], { owner }),
  });
  const { data: accounts = [], isSuccess: accountsLoaded, isLoading: accountsLoading } = useQuery({
    queryKey: ["accounts"],
    queryFn: getAccountsApi,
  });
  const { data: categories = [] } = useQuery({ queryKey: ["categories"], queryFn: getCategoriesApi });
  const { data: counterparties = [] } = useQuery({
    queryKey: ["counterparties"],
    queryFn: getCounterpartiesApi,
  });
  const { data: inboxCount = 0 } = useQuery({
    queryKey: ["inbox", "pending-count"],
    queryFn: getInboxPendingCountApi,
    staleTime: 30 * 1000,
  });
  const { budgets } = useBudgets();
  const { data: shoppingLists = [] } = useQuery({
    queryKey: ["shopping-lists"],
    queryFn: getShoppingListsApi,
  });
  const { data: goals = [] } = useQuery({ queryKey: ["goals"], queryFn: getGoalsApi });
  const { data: members = [] } = useQuery({ queryKey: ["users"], queryFn: getUsersApi });
  const { data: meters = [] } = useQuery({ queryKey: ["utilityMeters"], queryFn: getMeters });

  const { items: reminders } = useReminders();

  const recent = useMemo(
    () =>
      collapseTransfers(
        sortTransactions((recentQuery.data ?? []) as TransactionListItem[]),
        accounts,
      ).slice(0, recentLimit),
    [recentQuery.data, accounts, recentLimit],
  );

  // «Потребує уваги»: чеки, строки, борги нам, комуналка, наші борги.
  const attention = useMemo<AttentionItem[]>(() => {
    const items: AttentionItem[] = [];

    if (inboxCount > 0) {
      items.push({
        key: "inbox",
        title: `${inboxCount} ${plural(inboxCount, "чек чекає", "чеки чекають", "чеків чекають")} розбору`,
        subtitle: "Підтвердьте збіг або оберіть рахунок",
        to: "/transactions?filter=inbox",
        tint: "green",
        icon: "inbox",
      });
    }

    // Багато строків одразу не мають витіснити решту Огляду.
    const due = reminders.filter((r) => r.active);
    for (const r of due.slice(0, due.length > MAX_REMINDERS ? MAX_REMINDERS - 1 : MAX_REMINDERS)) {
      items.push({
        key: r.key,
        title: r.title,
        subtitle: r.text,
        to: r.link ?? "/reminders",
        tint: r.days < 0 ? "orange" : "yellow",
        icon: { reminder: r.kind },
      });
    }
    if (due.length > MAX_REMINDERS) {
      const more = due.length - MAX_REMINDERS + 1;
      items.push({
        key: "reminders",
        title: `Ще ${more} ${plural(more, "нагадування", "нагадування", "нагадувань")}`,
        subtitle: due.slice(MAX_REMINDERS - 1).map((r) => r.title).join(", "),
        to: "/reminders",
        tint: "yellow",
        icon: { reminder: "custom" },
      });
    }

    // Баланс контрагента: + нам винні, − ми винні (у валюті рахунку, без конвертації).
    const utilityIds = new Set(meters.map((m) => m.counterparty_id).filter(Boolean));
    const owedToUs: { name: string; amount: number }[] = [];
    let utilityDue = 0;
    let weOwe = 0;
    for (const cp of counterparties) {
      const balance = (cp.balances || [])
        .filter((b) => b.currency === currency)
        .reduce((sum, b) => sum + b.balance, 0);
      if (balance > 0) owedToUs.push({ name: cp.name, amount: balance });
      if (balance < 0 && utilityIds.has(cp.id)) utilityDue += -balance;
      else if (balance < 0) weOwe += -balance;
    }

    if (owedToUs.length > 0) {
      const total = owedToUs.reduce((sum, d) => sum + d.amount, 0);
      items.push({
        key: "owed",
        title: `Вам винні ${money(total)}`,
        subtitle: owedToUs
          .sort((a, b) => b.amount - a.amount)
          .map((d) => d.name)
          .join(", "),
        to: "/debts",
        tint: "blue",
        icon: "owed",
      });
    }
    if (utilityDue > 0) {
      items.push({
        key: "utility",
        title: "Комуналка до сплати",
        subtitle: money(utilityDue),
        to: "/utility",
        tint: "yellow",
        icon: "utility",
      });
    }
    if (weOwe > 0) {
      items.push({
        key: "debt",
        title: `Ви винні ${money(weOwe)}`,
        subtitle: "Відкриті борги",
        to: "/debts",
        tint: "orange",
        icon: "debt",
      });
    }
    return items;
    // money залежить лише від currency і language
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inboxCount, reminders, counterparties, meters, currency, language]);

  const shopping = useMemo(() => {
    const withLeft = shoppingLists
      .map((list) => ({ list, left: (list.items || []).filter((i) => !i.is_bought) }))
      .filter((x) => x.left.length > 0)
      .sort((a, b) => b.list.updated_at - a.list.updated_at);
    const first = withLeft[0];
    if (!first) return null;
    return {
      id: first.list.id,
      title: first.list.title,
      preview: first.left.slice(0, 3).map((i) => i.name).join(" · "),
      left: first.left.length,
    };
  }, [shoppingLists]);

  const goal = useMemo(() => {
    const active = goals
      // Досягнуті не показуємо: на огляді потрібна ціль, на яку ще збираєте.
      .filter((g) => g.status === "active" && g.target_amount > 0 && g.current_amount < g.target_amount)
      .map((g) => ({ g, pct: Math.min(99, Math.floor((g.current_amount / g.target_amount) * 100)) }))
      .sort((a, b) => b.pct - a.pct);
    const first = active[0];
    if (!first) return null;
    return {
      id: first.g.id,
      name: first.g.name,
      pct: first.pct,
      progress: `${balanceText(formatMoney(first.g.current_amount, first.g.currency, language, false))} з ${balanceText(formatMoney(first.g.target_amount, first.g.currency, language, false))}`,
    };
    // Сховані суми — інший текст того самого поступу.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goals, language, amountsHidden]);

  return {
    // undefined, доки не завантажилось: «0 ₴» виглядало б як порожні рахунки.
    balance: balanceQuery.data?.total_balance,
    monthReady: !!monthQuery.data,
    /** Перше завантаження: блоки зʼявляються разом, а не по одному, розсуваючи екран. */
    isLoading: balanceQuery.isLoading || monthQuery.isLoading || recentQuery.isLoading || accountsLoading,
    prevMonthEnd: prevTo,
    monthExpense: monthQuery.data?.total_expense ?? 0,
    monthIncome: monthQuery.data?.total_income ?? 0,
    prevMonthExpense: prevMonthQuery.data?.total_expense ?? 0,
    monthFrom,
    prevMonthFrom: prevFrom,
    goals,
    recent,
    /** Ще жодного рахунку: замість нулів показуємо, з чого почати. */
    isNew: accountsLoaded && !accounts.some((a) => !a.is_group && !a.is_archived),
    noOperations: recentQuery.isSuccess && recent.length === 0,
    accounts: accounts,
    categories: categories as Category[],
    attention,
    // Сімейні ліміти поруч із грішми однієї людини лише плутали б.
    budgets: person ? [] : budgets,
    shopping,
    goal,
    members,
    owner,
    isMine,
    person,
    currency,
    language,
  };
}
