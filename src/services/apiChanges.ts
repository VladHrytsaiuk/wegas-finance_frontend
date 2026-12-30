import { isAxiosError } from "axios";

import api from "./Axios";

/** Позначка, яка міняється після кожної зміни в родині; null — сервер її ще не знає. */
export const getChangesApi = async (): Promise<string | null> => {
  try {
    return (await api.get<{ version: string }>("/changes")).data.version;
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 404) return null;
    throw error;
  }
};
