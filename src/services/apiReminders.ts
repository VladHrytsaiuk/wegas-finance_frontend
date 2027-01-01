import { isAxiosError } from "axios";

import api from "./Axios";

export type ReminderKind = "custom" | "payment" | "credit" | "warranty" | "insurance" | "service" | "utility" | "book";
export type ReminderRepeat = "" | "month" | "quarter" | "year";

export interface ReminderItem {
  key: string;
  /** Лише власні: їх можна змінити й виконати. */
  id?: string;
  kind: ReminderKind;
  /** Регулярний платіж із шаблонів. */
  template_id?: string;
  title: string;
  /** Готове речення про строк. */
  text: string;
  /** "2026-12-31"; порожня, коли строк лише за пробігом. */
  date: string;
  days: number;
  /** Час діяти. */
  active: boolean;
  link?: string;
  note?: string;
  repeat?: ReminderRepeat | "week";
  lead_days: number;
  family?: boolean;
  /** Число місяця, якого тримається повтор. */
  anchor_day?: number;
}

export interface ReminderSettings {
  warranty: boolean;
  insurance: boolean;
  service: boolean;
  utility: boolean;
  /** З якого числа знімати показники. */
  utility_day: number;
  telegram: boolean;
  telegram_linked: boolean;
}

export interface ReminderList {
  items: ReminderItem[];
  /** null — сервер ще старий і нагадувань не знає. */
  settings: ReminderSettings | null;
}

export interface ReminderInput {
  title: string;
  note: string;
  date: string;
  repeat: ReminderRepeat;
  lead_days: number;
  family: boolean;
}

export const getRemindersApi = async (): Promise<ReminderList> => {
  try {
    const { data } = await api.get<ReminderList>("/reminders");
    return data;
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 404) return { items: [], settings: null };
    throw error;
  }
};

export const createReminderApi = async (input: ReminderInput) => {
  await api.post("/reminders", input);
};

export const updateReminderApi = async (id: string, input: ReminderInput) => {
  await api.put(`/reminders/${id}`, input);
};

export const deleteReminderApi = async (id: string) => {
  await api.delete(`/reminders/${id}`);
};

/** Разове закривається, повторюване переходить на наступну дату. */
export const doneReminderApi = async (id: string) => {
  await api.post(`/reminders/${id}/done`);
};

/** Скасовує «виконано»: повертає дату, яка була. */
export const undoneReminderApi = async (id: string, date: string) => {
  await api.delete(`/reminders/${id}/done`, { params: { date } });
};

/** Ховає розраховане нагадування про цей строк; про наступний нагадає знову. */
export const hideReminderApi = async (key: string, undo = false) => {
  await api.post("/reminders/hide", { key, undo });
};

export const saveReminderSettingsApi = async (settings: ReminderSettings) => {
  await api.put("/reminders/settings", settings);
};
