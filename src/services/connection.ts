import axios from "axios";

/** Сервер недоступний: запит не дійшов або проксі відповів 502/503/504. */
export const isConnectionError = (error: unknown) =>
  axios.isAxiosError(error) && (!error.response || [502, 503, 504].includes(error.response.status));

export const NO_CONNECTION = "Немає звʼязку із сервером. Спробуйте ще раз.";
