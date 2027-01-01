import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";

import { useSettings } from "../../../context/SettingsContext";
import { usePeriodParam } from "../../../desktop/usePeriodParam";
import { useMoneyScope } from "../../../hooks/useMoneyScope";
import { useAccountLabel } from "../../../mobile/accountBank";
import { plural } from "../../../mobile/plural";
import { useUrlState } from "../../../mobile/useUrlState";
import { getAccountsApi } from "../../../services/apiAccounts";
import type { StatsFilter } from "../../../services/apiStats";
import { formatMoney } from "../../../utils/helpers";
import { comparisonFor } from "./statistics";

// Фільтри статистики живуть в адресі, тож зі списку категорій на сторінку
// категорії й назад вони переходять самі.

export function useStatFilters() {
  const { currency, language } = useSettings();
  const { owner } = useMoneyScope();
  const [params] = useSearchParams();
  const { period, setPeriod, custom, setCustom, range } = usePeriodParam("30d");
  const [accountsParam, setAccountsParam] = useUrlState<string>("accounts", "");
  const accountIds = useMemo(() => (accountsParam ? accountsParam.split(",") : []), [accountsParam]);
  const { data: everyAccount = [] } = useQuery({ queryKey: ["accounts"], queryFn: getAccountsApi });
  // Закритий власником рахунок у статистиці нічого не дасть.
  const accounts = useMemo(() => everyAccount.filter((a) => !a.closed), [everyAccount]);

  const filter: StatsFilter = { from: range.from, to: range.to, accountIds, currency, owner };
  // Той самий відрізок раніше: з ним порівнюємо підсумок, графік і кожен рядок.
  const compare = useMemo(() => comparisonFor(period, range), [period, range]);
  const accountLabel = useAccountLabel();
  const only = accounts.find((a) => a.id === accountIds[0]);
  const accountsLabel =
    accountIds.length === 0
      ? "Усі рахунки"
      : accountIds.length === 1
        ? (only ? accountLabel(only) : "1 рахунок")
        : `${accountIds.length} ${plural(accountIds.length, "рахунок", "рахунки", "рахунків")}`;

  /** Адреса іншого екрана статистики з тими самими фільтрами й поправками. */
  const link = (path: string, changes: Record<string, string | null> = {}) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value === null) next.delete(key);
      else next.set(key, value);
    }
    const query = next.toString();
    return query ? `${path}?${query}` : path;
  };

  return {
    period,
    setPeriod,
    custom,
    setCustom,
    range,
    accounts,
    accountIds,
    setAccountIds: (ids: string[]) => setAccountsParam(ids.join(",")),
    accountsLabel,
    filter,
    /** Рахунки, людина й валюта — спільна частина ключів запитів. */
    scopeKey: [accountsParam, owner ?? "", currency] as const,
    compare,
    owner,
    currency,
    language,
    money: (minor: number) => formatMoney(minor, currency, language, false),
    link,
  };
}

export type StatFilters = ReturnType<typeof useStatFilters>;
