import { isAxiosError } from "axios";

import api from "./Axios";

export type PocketRepeat = "week" | "month";

/** Кишенькові однієї дитини. Самій дитині рахунків не показують. */
export interface Pocket {
  child_id: string;
  amount: number;
  currency: string;
  repeat: PocketRepeat;
  next_date: string;
  auto: boolean;
  auto_error?: string;
  template_id?: string;
  account_id?: string;
  target_account_id?: string;
  /** false — дає інший дорослий зі свого закритого рахунку. */
  can_edit: boolean;
}

export interface PocketInput {
  amount: number;
  account_id: string;
  /** Порожньо — перший рахунок дитини, а якщо його немає, новий гаманець. */
  target_account_id: string;
  repeat: PocketRepeat;
  next_date: string;
  auto: boolean;
}

export interface MoneyRequest {
  id: string;
  user_id: string;
  account_id: string;
  amount: number;
  currency: string;
  reason: string;
  status: "waiting" | "given" | "declined";
  /** Скільки дали: могло бути менше, ніж просили. */
  given: number;
  answer: string;
  created_at: number;
  /** Не порожньо — це винагорода за справу. */
  chore_id?: string;
  /** Не порожньо — винагорода за прочитані книжки. */
  reading_goal_id?: string;
}

/** null — сервер ще старий і про гроші дитини не знає. */
const listOrNull = async <T>(url: string): Promise<T[] | null> => {
  try {
    const { data } = await api.get<T[]>(url);
    return data;
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 404) return null;
    throw error;
  }
};

export const getPocketsApi = () => listOrNull<Pocket>("/pocket-money");
export const savePocketApi = (child: string, input: PocketInput) => api.put(`/pocket-money/${child}`, input);
export const payPocketApi = (child: string, date: string) => api.post(`/pocket-money/${child}/pay`, { date });
export const deletePocketApi = (child: string) => api.delete(`/pocket-money/${child}`);

export const getMoneyRequestsApi = () => listOrNull<MoneyRequest>("/money-requests");
export const askMoneyApi = (input: { amount: number; reason: string; account_id: string }) => api.post("/money-requests", input);
export const cancelMoneyRequestApi = (id: string) => api.delete(`/money-requests/${id}`);
export const giveMoneyApi = (id: string, input: { account_id: string; amount: number; answer: string }) => api.post(`/money-requests/${id}/give`, input);
export const declineMoneyApi = (id: string, answer: string) => api.post(`/money-requests/${id}/decline`, { answer });

export type ChoreRepeat = "" | "day" | "week";

/** Справа дитини з винагородою. «Зроблено» чекає підтвердження так само, як прохання про гроші. */
export interface Chore {
  id: string;
  user_id: string;
  title: string;
  amount: number;
  currency: string;
  repeat: ChoreRepeat;
  next_date: string;
  state: "open" | "waiting" | "later";
  request_id?: string;
  /** Останнього разу дорослий відповів «Ще не готово». */
  not_yet: boolean;
  answer?: string;
}

export interface ChoreInput {
  child_id: string;
  title: string;
  amount: number;
  repeat: ChoreRepeat;
}

export const getChoresApi = () => listOrNull<Chore>("/chores");
export const saveChoreApi = (input: ChoreInput, id?: string) => (id ? api.put(`/chores/${id}`, input) : api.post("/chores", input));
export const deleteChoreApi = (id: string) => api.delete(`/chores/${id}`);
export const choreDoneApi = (id: string) => api.post(`/chores/${id}/done`);
