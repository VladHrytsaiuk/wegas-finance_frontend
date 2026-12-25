import api from "./Axios";
import { withPendingShopping } from "../offline/shopping";

// Додаємо export type для безпеки
export interface ShoppingItem {
  id: string;
  list_id: string;
  name: string;
  is_bought: boolean;
}

export interface ShoppingList {
  id: string;
  // 🔥 ДОДАЄМО ПРОПУЩЕНІ ПОЛЯ
  user_id: string;
  family_id: string;
  created_at: number;
  updated_at: number;

  title: string;
  color: string;
  visibility: string;
  hidden_from: string;
  items: ShoppingItem[];
}

// --- СПИСКИ ---
export const getShoppingListsApi = async (): Promise<ShoppingList[]> => {
  const response = await api.get("/shopping-lists");
  const data = response.data || [];

  // Мапимо дані, щоб гарантувати структуру
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return withPendingShopping(data.map((list: any) => ({
    ...list,
    items: list.items || [],
  })));
};

export const createShoppingListApi = async (data: Partial<ShoppingList>) => {
  const response = await api.post("/shopping-lists", data);
  return response.data;
};

export const updateShoppingListApi = async (data: Partial<ShoppingList>) => {
  const { id, ...rest } = data;
  const response = await api.put(`/shopping-lists/${id}`, rest);
  return response.data;
};

export const deleteShoppingListApi = async (id: string) => {
  const response = await api.delete(`/shopping-lists/${id}`);
  return response.data;
};

// Пункти (додати, відмітити, прибрати) ідуть через чергу: useShoppingActions.
