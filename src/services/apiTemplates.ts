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

/** Платіж, який повторюється в історії операцій, але шаблону не має. */
export interface TemplateSuggestion {
  /** Щоб більше не пропонувати: hideReminderApi(key). */
  key: string;
  title: string;
  account_id: string;
  category_id: string;
  counterparty_id: string;
  amount: number;
  repeat: TemplateRepeat;
  next_date: string;
  last_date: string;
  count: number;
}

export interface OperationTemplate extends TemplateInput {
  id: string;
  user_id: string;
  /** Число місяця, якого тримається повтор: 31-ше після лютого. */
  anchor_day?: number;
  /** Чому не вдалося записати самому. */
  auto_error?: string;
  /** Кишенькові цієї дитини: змінюють їх у «Родині». */
  child_id?: string;
  /** Платіж кредиту: після end_date його немає. */
  loan_id?: string;
  end_date?: string;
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

export const getTemplateSuggestionsApi = async (): Promise<TemplateSuggestion[]> => {
  try {
    const { data } = await api.get<TemplateSuggestion[]>("/templates/suggestions");
    return data;
  } catch (error) {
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
