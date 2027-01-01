import api from "./Axios";

// Опис типу для StorageType (вкладений об'єкт)
export interface StorageType {
  id: string;
  name: string;
  slug: string;
  icon: string;
  is_system: boolean;
}

export type AccountVisibility = "" | "sum" | "private";

// 🔥 ПОВНИЙ ІНТЕРФЕЙС РАХУНКУ
export interface Account {
  // Base Entity
  id: string;
  created_at: number;
  updated_at: number;

  // Ownership & Context
  user_id: string; // Щоб знати, чий це рахунок
  family_id: string;

  // Core Info
  name: string;
  type: "card" | "cash" | "piggy_bank" | "crypto";
  currency: string;

  // Balances (в копійках)
  balance: number; // Поточний баланс (розрахований)
  initial_balance: number; // Стартовий баланс

  // Visuals
  color: string; // Для готівки або фону
  icon?: string; // Опціонально (якщо використовується для Cash)

  // --- CARD SPECIFIC ---
  card_number?: string; // "1234" (останні 4 цифри)
  card_numbers?: string[]; // Основна картка та токени Apple Pay / Google Pay
  payment_system?: string; // "visa", "mastercard"
  bank_name?: string; // "monobank", "privatbank" (для скінів)
  card_type?: string; // "black", "platinum" (для скінів)

  // --- SAVINGS / GOALS ---
  storage_type_id?: string | null;
  storage_type?: StorageType; // Preloaded об'єкт
  goal_id?: string | null;
  round_up_target_account_id?: string | null;

  // System Flags
  is_synced?: boolean; // Чи синхронізовано з Моно
  is_archived?: boolean;
  /** Дата останньої операції, мс; 0 — операцій ще не було. */
  last_used_at?: number;
  /** Не входить у «Усього на рахунках». Поля немає — сервер ще не вміє. */
  out_of_total?: boolean;
  is_group?: boolean;
  /** Що бачить решта родини: "" — усе, sum — рахунок і залишок, private — нічого. Поля немає — сервер ще не вміє. */
  visibility?: AccountVisibility;
  /** Чужий рахунок, операцій якого вам не показують. */
  closed?: boolean;
  /** Кредитний ліміт; поля немає — сервер ще не вміє. */
  credit_limit?: number;
  /** До якого числа наступного місяця діє пільговий період; 31 — останній день, 0 — періоду немає. */
  grace_day?: number;

  calculated_balance?: number; // Може бути undefined
  card_design?: string;
}

export type AccountPayload = Omit<
  Account,
  "id" | "created_at" | "updated_at" | "balance" | "user_id" | "family_id"
> & { /** Власник; без нього — той, хто створює. */ user_id?: string };

export const getAccountsApi = async () => {
  const response = await api.get<Account[]>("/accounts");
  return response.data;
};

export const getAccountApi = async (id: string) => {
  const response = await api.get<Account>(`/accounts/${id}`);
  return response.data;
};

export interface AccountTurnover {
  income: number;
  expense: number;
  /** За весь час. */
  turnover: number;
}

export const getAccountTurnoverApi = async (id: string, from: number, to: number) => {
  const response = await api.get<AccountTurnover>(`/accounts/${id}/turnover`, { params: { from, to } });
  return response.data;
};

export const createAccountApi = async (data: AccountPayload) => {
  const response = await api.post<Account>("/accounts", data);
  return response.data;
};

export const updateAccountApi = async (
  data: Partial<AccountPayload> & { id: string },
) => {
  const { id, ...rest } = data;
  if (!id) throw new Error("ID рахунку обов'язковий для оновлення");

  const response = await api.put<Account>(`/accounts/${id}`, rest);
  return response.data;
};

export const deleteAccountApi = async (id: string) => {
  const response = await api.delete(`/accounts/${id}`);
  return response.data;
};

export const updateMobileAccountsOrderApi = async (accountIds: string[]) => {
  const response = await api.put<{ status: string }>("/accounts/mobile-order", {
    account_ids: accountIds,
  });
  return response.data;
};

/** Рахувати гроші рахунку в загальній сумі чи ні. */
export const setOutOfTotalApi = async (id: string, out: boolean) =>
  (await api.patch<Account>(`/accounts/${id}/total`, { out_of_total: out })).data;

export const setAccountVisibilityApi = async (id: string, visibility: AccountVisibility) =>
  (await api.patch<Account>(`/accounts/${id}/visibility`, { visibility })).data;

export interface AccountCredit {
  limit: number;
  grace_day: number;
  debt: number;
  available: number;
  /** Внести до due включно, щоб не платити відсотків. */
  to_pay: number;
  due: string;
}

export const getAccountCreditApi = async (id: string) => (await api.get<AccountCredit>(`/accounts/${id}/credit`)).data;

export const setAccountCreditApi = async (id: string, limit: number, graceDay: number) =>
  (await api.put<Account>(`/accounts/${id}/credit`, { limit, grace_day: graceDay })).data;

/** В архів і назад: рахунок зникає зі списків і загальної суми, операції лишаються. */
export const archiveAccountApi = async (id: string, archived: boolean) =>
  (await api.patch<Account>(`/accounts/${id}/archive`, { is_archived: archived })).data;

export const setRoundUpTargetApi = async (id: string, targetAccountId: string | null) =>
  (await api.patch<Account>(`/accounts/${id}/round-up-target`, { target_account_id: targetAccountId })).data;
