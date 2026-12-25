import type { ReactNode } from "react";
import { format, isSameYear, isToday, isYesterday } from "date-fns";
import { enUS, uk } from "date-fns/locale";
import {
  HiArrowsRightLeft,
  HiArrowUpRight,
  HiArrowDownLeft,
  HiBanknotes,
} from "react-icons/hi2";
import { HiOutlineBolt } from "react-icons/hi2";
import { useQuery } from "@tanstack/react-query";
import { getMeters } from "../../services/apiUtility";
import { formatMoney } from "../../utils/helpers";
import { useSettings } from "../../context/SettingsContext";
import {
  useTransactionItem,
  type TransactionListItem,
} from "../../hooks/Transactions/useTransactionItem";
import type { Account, Category } from "../../types";
import { Tile } from "./Tile";

const INCOMING = new Set(["income", "transfer_in", "loan_repay", "debt_take", "debt_in"]);

// Службові імена іконок з useTransactionItem, яких немає в ICON_MAP.
const SPECIAL_ICONS: Record<string, ReactNode> = {
  HiArrowsRightLeft: <HiArrowsRightLeft size={20} />,
  HiArrowLeft: <HiArrowsRightLeft size={20} />,
  HiArrowRight: <HiArrowsRightLeft size={20} />,
  HiBanknotes: <HiBanknotes size={20} />,
  DebtOut: <HiArrowUpRight size={20} />,
  DebtIn: <HiArrowDownLeft size={20} />,
  Handshake: <HiArrowsRightLeft size={20} />,
};

// Постачальники комуналки: оплату їм бекенд зберігає як «повернення боргу»,
// але для людини це комуналка, а не борг.
function useUtilityProviders() {
  const { data } = useQuery({ queryKey: ["utilityMeters"], queryFn: getMeters, staleTime: 5 * 60 * 1000 });
  return data;
}

/** «Сьогодні», «Вчора», «4 грудня», а для інших років «4 груд. 2025». */
function shortDay(date: number, language: string) {
  const day = new Date(date);
  const isUk = language !== "en";
  if (isToday(day)) return isUk ? "Сьогодні" : "Today";
  if (isYesterday(day)) return isUk ? "Вчора" : "Yesterday";
  return format(day, isSameYear(day, new Date()) ? "d MMMM" : "d MMM yyyy", { locale: isUk ? uk : enUS });
}

export interface TxRowProps {
  transaction: TransactionListItem;
  categories: Category[];
  accounts: Account[];
  /** Показати час під сумою (у стрічці операцій). */
  showTime?: boolean;
  /** Показати день: для списків, де операції не згруповано за днями. */
  showDay?: boolean;
  /** Готовий підпис замість «категорія · рахунок» (напр. «Звідки → Куди»). */
  subtitle?: string;
  /** На екрані самого рахунку його назву в кожному рядку не повторюємо. */
  hideAccount?: boolean;
}

/** Усе, що показує рядок операції: спільне для стрічки й таблиці на ПК. */
export function useTxRow({ transaction, categories, accounts, hideAccount }: TxRowProps) {
  const { currency: baseCurrency, language } = useSettings();
  const view = useTransactionItem({
    transaction,
    categories,
    accounts,
    baseCurrency,
    language,
  });

  const type = (transaction.type || "").toLowerCase();
  const txCurrency =
    accounts.find((a) => a.id === transaction.account_id)?.currency ||
    transaction.account?.currency ||
    transaction.currency ||
    baseCurrency;
  const sign = view.isTransfer ? "" : INCOMING.has(type) ? "+" : "−";
  const amount = `${sign}${formatMoney(Math.abs(transaction.amount), txCurrency, language)}`;
  const tone = view.isForgiveness ? "muted" : type === "income" ? "income" : "default";

  const meters = useUtilityProviders();
  const isUtility =
    (type === "debt_repay" || type === "debt_take") &&
    !!transaction.counterparty_id &&
    !!meters?.some((m) => m.counterparty_id === transaction.counterparty_id);
  const kind = isUtility ? (type === "debt_repay" ? "Комуналка" : "Нарахування") : view.subtitle;
  // Нарахування не проходить через рахунок, тож і писати його нема чого.
  const account = hideAccount || (isUtility && type === "debt_take") ? "" : view.accountName;

  return {
    title: view.title,
    kind,
    account,
    amount,
    tone,
    time: view.timeFormatted,
    day: shortDay(transaction.date, language),
    note: view.note,
    tile: (
      <Tile
        logo={view.isTransfer || view.isDebt ? null : view.logoUrl}
        iconName={view.iconName}
        icon={
          isUtility ? (
            <HiOutlineBolt size={20} />
          ) : view.isTransfer ? (
            SPECIAL_ICONS.HiArrowsRightLeft
          ) : (
            SPECIAL_ICONS[view.iconName]
          )
        }
        color={view.color}
        tint={isUtility ? "yellow" : view.isTransfer || view.isDebt ? "gray" : "green"}
      />
    ),
  } as const;
}
