import { isAxiosError } from "axios";

import api from "./Axios";

export interface PushSettings {
  reminders: boolean;
  money: boolean;
  waiting: boolean;
  week: boolean;
  invest: boolean;
  /** Старий сервер цих трьох ще не знає. */
  category?: boolean;
  receipt?: boolean;
  /** У копійках. */
  receipt_from?: number;
  hide_amounts: boolean;
  quiet_from: number;
  quiet_to: number;
}

export interface PushDevice {
  id: string;
  name: string;
  created_at: number;
  /** Саме цей пристрій. */
  current: boolean;
}

export interface PushState {
  public_key: string;
  settings: PushSettings;
  devices: PushDevice[];
}

/** null — сервер ще старий і сповіщень не знає. */
export const getPushStateApi = async (endpoint: string): Promise<PushState | null> => {
  try {
    const { data } = await api.post<PushState>("/push/state", { endpoint });
    return data;
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 404) return null;
    throw error;
  }
};

export const addPushDeviceApi = async (device: { endpoint: string; p256dh: string; auth: string; name: string }) => {
  await api.post("/push/devices", device);
};

export const removePushDeviceApi = async (device: { id?: string; endpoint?: string }, token?: string) => {
  // Під час виходу токен уже стерто, а пристрій ще треба відписати.
  await api.post("/push/devices/remove", device, token ? { headers: { Authorization: `Bearer ${token}` } } : undefined);
};

export const testPushApi = async (endpoint: string) => {
  await api.post("/push/test", { endpoint });
};

export const savePushSettingsApi = async (settings: PushSettings) => {
  await api.put("/push/settings", settings);
};
