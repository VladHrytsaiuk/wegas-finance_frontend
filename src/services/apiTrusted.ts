import { isAxiosError } from "axios";

import api from "./Axios";
import type { InvestCurrency, InvestHolding, InvestPayout, Num, InvestAccountKind } from "./apiInvest";
import type { TransactionListItem } from "../hooks/Transactions/useTransactionItem";

// Довірений доступ: власник дозволяє дорослому зі своєї родини побачити закрите. Лише перегляд.

export type TrustedState = "closed" | "waiting" | "open";

/** Кому довіряю я. */
export interface TrustedGiven {
  id: string;
  trusted_id: string;
  state: TrustedState;
  invest: boolean;
  accounts: boolean;
  note: string;
  /** 0 — видно одразу. */
  wait_days: number;
  requested_at: number;
  opens_at: number;
  opened_at: number;
  seen_at: number;
}

/** Хто довіряє мені. Що саме, видно лише після відкриття. */
export interface TrustedReceived {
  id: string;
  owner_id: string;
  state: TrustedState;
  wait_days: number;
  opens_at: number;
  declined_at: number;
}

export interface TrustedInput {
  invest: boolean;
  accounts: boolean;
  note: string;
  wait_days: number;
}

export interface TrustedAccount {
  id: string;
  name: string;
  type: string;
  color: string;
  bank_name: string;
  card_number: string;
  currency: string;
  balance: number;
  credit_limit: number;
  is_archived: boolean;
}

export interface TrustedView {
  owner_id: string;
  note: string;
  /** null — цього не довірено. */
  invest: {
    currency: InvestCurrency;
    value: Num;
    accounts: { id: string; name: string; kind: InvestAccountKind; institution: string; note: string; value: Num; holdings: InvestHolding[] | null }[];
    payouts: InvestPayout[];
  } | null;
  accounts: TrustedAccount[] | null;
  loans: { id: string; name: string; currency: string; left: number; next_date: string; next_payment: number }[] | null;
}

/** null — сервер ще старий. */
export const getTrustedApi = async (): Promise<{ given: TrustedGiven[]; received: TrustedReceived[] } | null> => {
  try {
    return (await api.get<{ given: TrustedGiven[]; received: TrustedReceived[] }>("/trusted-access")).data;
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 404) return null;
    throw error;
  }
};

export const saveTrustedApi = (person: string, input: TrustedInput) => api.put(`/trusted-access/person/${person}`, input);
export const removeTrustedApi = (id: string) => api.delete(`/trusted-access/${id}`);
export const trustedActionApi = (id: string, action: "ask" | "cancel" | "open" | "close") => api.post(`/trusted-access/${id}/${action}`);
export const getTrustedViewApi = async (id: string) => (await api.get<TrustedView>(`/trusted-access/${id}`)).data;
export const getTrustedOperationsApi = async (id: string, account: string, offset: number) =>
  (await api.get<{ account: TrustedAccount; items: TransactionListItem[]; total: number }>(`/trusted-access/${id}/accounts/${account}`, { params: { offset } })).data;
