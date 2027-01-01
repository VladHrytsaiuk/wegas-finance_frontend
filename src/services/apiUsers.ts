import api from "./Axios";

// --- ОСОБИСТИЙ ПРОФІЛЬ ---

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  /** tato, mama, syn, donka; порожній — літера імені. */
  avatar_url?: string;
  role_id?: string;
  family_id?: string;
  base_currency?: string;
  mobile_accounts_order?: string;
  has_password?: boolean;
  has_pin?: boolean;
  has_passkeys?: boolean;
  /** Коли зітреться акаунт; 0 — не видаляється, поля немає на старому сервері. */
  delete_at?: number;
}

export interface UpdateUserData {
  id: string;
  name?: string;
  email?: string;
  role_id?: string;
  avatar_url?: string;
  /** Новий пароль; порожнє — лишити як є. */
  password?: string;
}

// Отримати дані про себе (хто залогінився)
export const getMeApi = async (): Promise<UserProfile> => {
  const response = await api.get<UserProfile>("/users/me", { timeout: 12_000 });
  return response.data;
};
export const getFamilyMembers = async (): Promise<UserProfile[]> => {
  const { data } = await api.get<UserProfile[]>("/users");
  return data;
};

// Оновити свій профіль (ім'я, email)
export const updateProfileApi = async (data: {
  name: string;
  email: string;
  avatar_url?: string;
}): Promise<UserProfile> => {
  const response = await api.put<UserProfile>("/users/me", data);
  return response.data;
};

// Змінити свій пароль
export const changePasswordApi = async (data: {
  old_password: string;
  new_password: string;
}): Promise<{ message: string }> => {
  const response = await api.put<{ message: string }>("/users/password", data);
  return response.data;
};

// Видалити ПІН-код
export const removePinApi = async (): Promise<{ status: string }> => {
  const response = await api.delete<{ status: string }>("/users/pin");
  return response.data;
};

/** Видалити свій акаунт через 30 днів; повертає дату. */
export const askDeletionApi = async (password: string) =>
  (await api.post<{ delete_at: number }>("/users/me/deletion", { password })).data.delete_at;

export const keepAccountApi = async () => {
  await api.delete("/users/me/deletion");
};

// Видалити всі Passkeys
export const removePasskeysApi = async (): Promise<{ status: string }> => {
  const response = await api.delete<{ status: string }>("/users/passkeys");
  return response.data;
};

// --- УПРАВЛІННЯ РОДИНОЮ (СІМ'ЄЮ) ---

// Отримати список всіх членів сім'ї
export const getUsersApi = async (): Promise<UserProfile[]> => {
  const response = await api.get<UserProfile[]>("/users");
  return response.data;
};

export interface CreateUserData {
  name: string;
  email: string;
  password?: string;
  role_id: string;
  avatar_url?: string;
}

// ... (other functions remain the same)

// Додати нового члена в МОЮ сім'ю
// ВАЖЛИВО: Маршрут змінено на /family/users
export const addUserApi = async (data: CreateUserData): Promise<UserProfile> => {
  // data: { name, email, password, role_id }
  const response = await api.post<UserProfile>("/family/users", data);
  return response.data;
};

// Оновити дані іншого користувача (для Адміна/CEO)
export const updateUserApi = async ({
  id,
  ...data
}: UpdateUserData): Promise<UserProfile> => {
  const response = await api.put<UserProfile>(`/users/${id}`, data);
  return response.data;
};

/** Вийти з родини у власну: рахунки з операціями переходять разом із людиною. */
export const leaveFamilyApi = async () => {
  await api.post("/family/leave");
};

// Видалити користувача з сім'ї
export const deleteUserApi = async (id: string): Promise<{ message: string }> => {
  const response = await api.delete<{ message: string }>(`/users/${id}`);
  return response.data;
};
