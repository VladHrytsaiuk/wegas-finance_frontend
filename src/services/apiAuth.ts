import api from "./Axios";

export interface LoginPayload {
  email: string;
  password?: string;
  /** Код другого кроку, якщо людина його ввімкнула. */
  otp?: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password?: string;
  invite_code?: string;
}

export interface AuthResponse {
  token: string;
  user: {
    id: string;
    name: string;
    email: string;
    role_id: string;
    base_currency?: string;
    has_pin?: boolean;
    has_passkeys?: boolean;
  };
}

export const loginApi = async ({
  email,
  password,
  otp,
}: LoginPayload): Promise<AuthResponse> => {
  const response = await api.post<AuthResponse>(`/login`, { email, password, ...(otp && { otp }) });
  return response.data;
};

// 👇 Додали invite_code
export const registerApi = async ({
  name,
  email,
  password,
  invite_code,
}: RegisterPayload): Promise<AuthResponse> => {
  const response = await api.post<AuthResponse>(`/users`, {
    name,
    email,
    password,
    invite_code, // <--- Важливо
    role_id: "", // Можна прибрати, якщо бекенд сам ставить дефолтну роль
  });
  return response.data;
};

// Вхід із кодом: другий крок після пароля.

export const getTwoFactorApi = async () =>
  (await api.get<{ enabled: boolean; recovery_left: number }>("/users/two-factor")).data;
export const beginTwoFactorApi = async () => (await api.post<{ secret: string; url: string }>("/users/two-factor")).data;
export const enableTwoFactorApi = async (code: string) =>
  (await api.post<{ recovery_codes: string[] }>("/users/two-factor/enable", { code })).data.recovery_codes;
export const disableTwoFactorApi = async (code: string) => {
  await api.post("/users/two-factor/disable", { code });
};

// Новий пароль без старого: посилання в Telegram або від адміністратора.

export const forgotPasswordApi = async (email: string) => {
  await api.post("/password/forgot", { email });
};
export const resetPasswordApi = async (data: { token: string; password: string }) => {
  await api.post("/password/reset", data);
};

// Вихід: сервер забирає cookie, яка інакше тримала б вхід ще місяць.
export const logoutApi = async () => {
  await api.post("/logout");
};
