import api from "./Axios";
import type { TransactionListItem } from "../hooks/Transactions/useTransactionItem";

export interface DashboardStats {
  total_balance: number;
  monthly_income: number;
  monthly_expense: number;
  total_income: number;
  total_expense: number;
}

export interface TopStat {
  id?: string;
  color?: string;
  icon?: string;
  logo?: string;
  name: string;
  metadata: string;
  currency: string;
  total: number;
}

export interface TrendStat {
  date: string;
  total: number;
}

export interface Transaction {
  id: string;
  date: number;
  amount: number;
  type: "income" | "expense";
  category?: { name: string };
  counterparty?: { name: string };
  account: { currency: string; name: string }; // Додав name, бо ви його використовуєте
  note?: string; // Додав note
}

export interface StatsFilter {
  label?: string;
  from: number;
  to: number;
  accountIds: string[];
  currency?: string;
  /** Лише рахунки цієї людини; явно вибрані рахунки мають перевагу. */
  owner?: string;
}

/** Одна категорія (з підкатегоріями), контрагент або тег замість усіх операцій. */
export interface StatsSlice {
  categoryIds?: string[];
  counterpartyId?: string;
  tagId?: string;
}

const sliceParams = (slice?: StatsSlice) => ({
  category_ids: slice?.categoryIds?.join(",") || undefined,
  counterparty_id: slice?.counterpartyId,
  tag_id: slice?.tagId,
});

/** Операція і скільки з неї припадає на вибраний розріз (чек ділиться за товарами). */
export type LargestRow = TransactionListItem & { part: number };

// Допоміжний тип для параметрів recent, бо там currency може бути не потрібним
interface RecentParams {
  owner?: string;
  from?: number;
  to?: number;
}

export const statsService = {
  // 1. Головні цифри
  getDashboard: async (filter: StatsFilter): Promise<DashboardStats> => {
    const params = {
      from: filter.from,
      to: filter.to,
      currency: filter.currency,
      account_ids: filter.accountIds.join(","),
      owner: filter.owner,
    };
    const response = await api.get<DashboardStats>("/dashboard/stats", {
      params,
    });
    return response.data;
  },

  // 2. Топ списки
  getTopStats: async (
    type: "income" | "expense",
    entity: "category" | "tag" | "counterparty" | "person",
    filter: StatsFilter,
    limit?: number,
  ): Promise<TopStat[]> => {
    const params = {
      limit,
      type,
      entity,
      from: filter.from,
      to: filter.to,
      currency: filter.currency,
      account_ids: filter.accountIds.join(","),
      owner: filter.owner,
    };
    const response = await api.get<TopStat[]>("/dashboard/top", { params });
    return response.data;
  },

  // 3. Тренд
  getTrend: async (
    type: "income" | "expense",
    filter: StatsFilter,
    options: { slice?: StatsSlice; byMonth?: boolean } = {},
  ): Promise<TrendStat[]> => {
    const params = {
      type,
      ...sliceParams(options.slice),
      by: options.byMonth ? "month" : undefined,
      from: filter.from,
      to: filter.to,
      currency: filter.currency,
      account_ids: filter.accountIds.join(","),
      owner: filter.owner,
      // дні рахуються за часом користувача, а не UTC
      tz_offset: -new Date().getTimezoneOffset(),
    };
    const response = await api.get<TrendStat[]>("/dashboard/trend", { params });
    return response.data;
  },

  /** Найбільші операції періоду; count — скільки їх усього. */
  getLargest: async (
    type: "income" | "expense",
    filter: StatsFilter,
    limit: number,
    slice?: StatsSlice,
  ): Promise<{ count: number; rows: LargestRow[] }> => {
    const params = {
      type,
      ...sliceParams(slice),
      from: filter.from,
      to: filter.to,
      account_ids: filter.accountIds.join(","),
      owner: filter.owner,
      limit,
    };
    const response = await api.get<{ count: number; rows: LargestRow[] }>("/dashboard/largest", { params });
    return response.data;
  },

  // 4. Останні транзакції - ВИПРАВЛЕНО
  getRecent: async (
    accountIds: string[],
    filter?: RecentParams,
  ): Promise<Transaction[]> => {
    const params: Record<string, string | number> = {
      account_ids: accountIds.join(","),
    };

    if (filter?.owner) params.owner = filter.owner;

    // ВАЖЛИВО: Перевіряємо на undefined, щоб пропустити 0 (Весь час)
    if (filter?.from !== undefined) {
      params.from = filter.from;
    }
    if (filter?.to !== undefined) {
      params.to = filter.to;
    }

    const response = await api.get<Transaction[]>("/dashboard/recent", {
      params,
    });
    return response.data;
  },
};
