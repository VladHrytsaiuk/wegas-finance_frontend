import { isAxiosError } from "axios";

import api from "./Axios";

export interface HistoryField {
  field: string;
  /** Назва товару. */
  name?: string;
  /** Суми в копійках, дати в мілісекундах; порожньо — не було або не видно. */
  was: string;
  now: string;
  was_unit?: string;
  now_unit?: string;
}

export interface HistoryEntry {
  id: string;
  action: "changed" | "deleted" | "restored" | "erased";
  at: number;
  /** null — змінив сервер. */
  user: { id: string; name: string; avatar_url?: string; role_id?: string } | null;
  fields: HistoryField[];
  operation?: { id: string; title: string; type: string; amount: number; currency: string; deleted: boolean };
  /** Скільки операцій змінила ця дія. */
  count?: number;
}

export const getOperationHistoryApi = async (id: string) => (await api.get<HistoryEntry[]>(`/transactions/${id}/history`)).data;

/** null — сервер ще не веде історії. */
export const getFamilyHistoryApi = async (before: number): Promise<{ entries: HistoryEntry[]; next: number } | null> => {
  try {
    return (await api.get<{ entries: HistoryEntry[]; next: number }>("/transactions/history", { params: before ? { before } : undefined })).data;
  } catch (err) {
    if (isAxiosError(err) && err.response?.status === 404) return null;
    throw err;
  }
};
