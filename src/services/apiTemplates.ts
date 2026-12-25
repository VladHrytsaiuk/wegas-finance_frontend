import { isAxiosError } from "axios";

import api from "./Axios";

export type TemplateRepeat = "" | "week" | "month" | "quarter" | "year";

export interface TemplateInput {
  title: string;
  /** Як у нової операції: expense, income, transfer. */
  type: string;
  account_id: string;
  target_account_id: string;
  category_id: string;
  counterparty_id: string;
  asset_id: string;
  /** 0 — щоразу інша. */
  amount: number;
  note: string;
  tag_ids: string[] | null;
  repeat: TemplateRepeat;
  /** "2026-12-31"; порожня без повтору. */
  next_date: string;
  lead_days: number;
  /** Записувати без людини. */
  auto: boolean;
  family: boolean;
}

export interface OperationTemplate extends TemplateInput {
  id: string;
  user_id: string;
  /** Чому не вдалося записати самому. */
  auto_error?: string;
}

export const getTemplatesApi = async (): Promise<OperationTemplate[]> => {
  try {
    const { data } = await api.get<OperationTemplate[]>("/templates");
    return data;
  } catch (error) {
    // Сервер ще старий і шаблонів не знає.
    if (isAxiosError(error) && error.response?.status === 404) return [];
    throw error;
  }
};

export const createTemplateApi = async (input: TemplateInput) => {
  await api.post("/templates", input);
};

export const updateTemplateApi = async (id: string, input: TemplateInput) => {
  await api.put(`/templates/${id}`, input);
};

export const deleteTemplateApi = async (id: string) => {
  await api.delete(`/templates/${id}`);
};

/** Операцію записано з шаблону: платіж, строк якого настав, переходить на наступну дату. */
export const usedTemplateApi = async (id: string) => {
  await api.post(`/templates/${id}/used`);
};

/** Наступна дата без запису операції. */
export const skipTemplateApi = async (id: string) => {
  await api.post(`/templates/${id}/skip`);
};

export const unskipTemplateApi = async (id: string, date: string) => {
  await api.delete(`/templates/${id}/skip`, { params: { date } });
};
