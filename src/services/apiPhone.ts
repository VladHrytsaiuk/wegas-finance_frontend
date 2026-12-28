import { isAxiosError } from "axios";

import api from "./Axios";

export interface PhoneKey {
  id: string;
  name: string;
  /** Останні символи ключа. */
  tail: string;
  created_at: number;
  last_used_at: number;
}

export interface PhoneSource {
  id: string;
  title: string;
  /** Порожній — із цього джерела не записуємо. */
  account_id: string;
  /** Назва підходить до кількох карток: питаємо про кожну оплату. */
  ask?: boolean;
}

export interface PhoneOperation {
  id: string;
  source: string;
  kind: "wallet" | "notification";
  merchant: string;
  amount: number;
  currency: string;
  type: "expense" | "income";
  date: number;
  status: "recorded" | "waiting" | "duplicate" | "skipped";
  suggested?: string;
  /** Рахунки карток з такою самою назвою. */
  choices?: string[];
  account_id: string;
  transaction_id: string;
}

export interface PhoneState {
  keys: PhoneKey[];
  sources: PhoneSource[];
  waiting: PhoneOperation[];
  recent: PhoneOperation[];
  /** Сервер приймає чеки через «Поділитися». */
  receipts?: boolean;
}

/** Адреса, на яку пише телефон: завжди повна, бо поза сайтом «/api» нічого не означає. */
const phoneAddress = (path: string) => new URL(`${api.defaults.baseURL}/phone/${path}`, window.location.origin).href;
export const phoneUrl = () => phoneAddress("record");
export const phoneReceiptUrl = () => phoneAddress("receipt");

/** null — сервер ще старий. */
export const getPhoneApi = async (): Promise<PhoneState | null> => {
  try {
    const { data } = await api.get<PhoneState>("/phone");
    return data;
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 404) return null;
    throw error;
  }
};

/** Сам ключ сервер показує лише раз. */
export const createPhoneKeyApi = async (name: string) => {
  const { data } = await api.post<{ secret: string; key: PhoneKey }>("/phone/keys", { name });
  return data;
};

export const deletePhoneKeyApi = async (id: string) => {
  await api.delete(`/phone/keys/${id}`);
};

/** Запамʼятовує рахунок для картки чи банку й записує все, що чекало. Порожній рахунок — не записувати. */
export const assignPhoneApi = async (input: { operation_id?: string; source_id?: string; account_id: string }) => {
  const { data } = await api.post<{ recorded: number }>("/phone/assign", input);
  return data.recorded;
};

export const deletePhoneSourceApi = async (id: string) => {
  await api.delete(`/phone/sources/${id}`);
};

export const discardPhoneOperationApi = async (id: string) => {
  await api.delete(`/phone/operations/${id}`);
};

export const tryPhoneApi = async (text: string) => {
  const { data } = await api.post<{ operation: PhoneOperation | null; answer: { status: string; message: string } }>("/phone/try", { text });
  return data;
};
