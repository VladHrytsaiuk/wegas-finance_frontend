import api from "./Axios";

/** Ліміт витрат за категорією на місяць. */
export interface Budget {
  id: string;
  /** Порожній — сімейний, інакше особистий. */
  owner_id: string;
  category_id: string;
  /** Ліміт і витрачене (разом із підкатегоріями) у копійках. */
  amount: number;
  spent: number;
  currency: string;
}

export const getBudgetsApi = async (params: { from: number; to: number; personal: boolean }) => {
  const { data } = await api.get<Budget[]>("/budgets", { params });
  return data;
};

export const createBudgetApi = async (input: { category_id: string; amount: number; personal: boolean }) => {
  const { data } = await api.post<Budget>("/budgets", input);
  return data;
};

export const updateBudgetApi = async ({ id, amount }: { id: string; amount: number }) => {
  const { data } = await api.put<Budget>(`/budgets/${id}`, { amount });
  return data;
};

export const deleteBudgetApi = async (id: string) => {
  await api.delete(`/budgets/${id}`);
};
