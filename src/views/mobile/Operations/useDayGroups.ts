import { useMemo } from "react";
import { format, isThisYear, isToday, isYesterday, type Locale } from "date-fns";
import { uk, enUS } from "date-fns/locale";

import { useSettings } from "../../../context/SettingsContext";
import type { TransactionListItem } from "../../../hooks/Transactions/useTransactionItem";
import { collapseTransfers, type DisplayTransaction } from "../../../mobile/transfers";
import type { Account } from "../../../types";
import { formatMoney, sortTransactions } from "../../../utils/helpers";

export interface DayGroup {
  key: string;
  label: string;
  total: number;
  items: DisplayTransaction[];
}

export function dayLabel(date: Date, locale: Locale) {
  if (isToday(date)) return "Сьогодні";
  if (isYesterday(date)) return "Вчора";
  return format(date, isThisYear(date) ? "d MMMM" : "d MMMM yyyy", { locale });
}

export const signedMoney = (amount: number, currency: string, language: string) =>
  `${amount > 0 ? "+" : amount < 0 ? "−" : ""}${formatMoney(Math.abs(amount), currency, language)}`;

/** Групи по днях; підсумок дня — доходи мінус витрати в базовій валюті. */
export function useDayGroups(transactions: TransactionListItem[], accounts: Account[], oldestFirst = false): DayGroup[] {
  const { currency, language } = useSettings();
  const locale = language === "uk" ? uk : enUS;

  return useMemo(() => {
    const byDay = new Map<string, DayGroup>();
    for (const tx of collapseTransfers(sortTransactions(transactions), accounts)) {
      const date = new Date(tx.date);
      const key = format(date, "yyyy-MM-dd");
      if (!byDay.has(key)) byDay.set(key, { key, label: dayLabel(date, locale), total: 0, items: [] });
      const group = byDay.get(key)!;
      group.items.push(tx);
      const txCurrency = accounts.find((a) => a.id === tx.account_id)?.currency || tx.currency || currency;
      if (txCurrency === currency) {
        if (tx.type === "income") group.total += tx.amount;
        if (tx.type === "expense") group.total -= tx.amount;
      }
    }
    const groups = [...byDay.values()];
    if (!oldestFirst) return groups;
    return groups.reverse().map((g) => ({ ...g, items: [...g.items].reverse() }));
  }, [transactions, accounts, currency, locale, oldestFirst]);
}
