import { isAxiosError } from "axios";

import api from "./Axios";

export type TrashKind = "transaction" | "account" | "goal" | "asset" | "wish" | "list" | "template" | "reminder" | "receipt" | "loan" | "book";

export interface TrashItem {
  id: string;
  kind: TrashKind;
  title: string;
  /** 0 — суми немає. */
  amount: number;
  currency: string;
  /** Тип операції. */
  type: string;
  deleted_at: number;
  days_left: number;
}

/** null — сервер ще не вміє кошика. */
export const getTrashApi = async (): Promise<TrashItem[] | null> => {
  try {
    return (await api.get<TrashItem[]>("/trash")).data;
  } catch (err) {
    if (isAxiosError(err) && err.response?.status === 404) return null;
    throw err;
  }
};

export const restoreTrashApi = async (id: string) => {
  await api.post(`/trash/${id}/restore`);
};

/** Без id — увесь кошик. */
export const eraseTrashApi = async (id?: string) => {
  await api.delete(id ? `/trash/${id}` : "/trash");
};
