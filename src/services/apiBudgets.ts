import api from "./Axios";

export type BudgetPeriod = "month" | "year";

/** Ліміт витрат за однією чи кількома категоріями. Суми в копійках. */
export interface Budget {
  id: string;
  /** Порожній — сімейний, інакше особистий. */
  owner_id: string;
  category_id: string;
  category_ids: string[];
  /** Порожня — назвою служать категорії. */
  name: string;
  period: BudgetPeriod;
  /** Ліміт на період без перенесеного. */
  amount: number;
  rollover: boolean;
  /** Перенесено з попередніх місяців. */
  carry: number;
  /** Скільки можна витратити за період: ліміт разом із перенесеним. */
  limit: number;
  /** Витрачено за нинішній період разом із підкатегоріями. */
  spent: number;
  from: number;
  to: number;
  currency: string;
}

export interface BudgetInput {
  category_id: string;
  category_ids: string[];
  amount: number;
  name: string;
  period: BudgetPeriod;
  rollover: boolean;
}

export const getBudgetsApi = async (params: { from: number; to: number; personal: boolean }): Promise<Budget[]> => {
  const { data } = await api.get<(Partial<Budget> & Pick<Budget, "id" | "owner_id" | "category_id" | "amount" | "spent" | "currency">)[]>("/budgets", { params });
  // Старий сервер знає лише місячний ліміт на одну категорію.
  return data.map((b) => ({
    name: "",
    period: "month",
    rollover: false,
    carry: 0,
    category_ids: [b.category_id],
    from: params.from,
    to: params.to,
    ...b,
    limit: b.amount + (b.carry ?? 0),
  }));
};

export const createBudgetApi = async (input: BudgetInput & { personal: boolean }) => {
  const { data } = await api.post<{ id: string }>("/budgets", input);
  return data;
};

export const updateBudgetApi = async ({ id, ...input }: BudgetInput & { id: string }) => {
  const { data } = await api.put<{ id: string }>(`/budgets/${id}`, input);
  return data;
};

export const deleteBudgetApi = async (id: string) => {
  await api.delete(`/budgets/${id}`);
};

/** З якого числа в родини починається бюджетний місяць. */
export const getBudgetDayApi = async () => {
  const { data } = await api.get<{ start_day: number }>("/budgets/settings");
  return data.start_day;
};

export const saveBudgetDayApi = async (start_day: number) => {
  await api.put("/budgets/settings", { start_day });
};
