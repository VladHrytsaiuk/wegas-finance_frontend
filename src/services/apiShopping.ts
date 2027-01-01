import api from "./Axios";
import { withPendingShopping } from "../offline/shopping";

// Додаємо export type для безпеки
export interface ShoppingItem {
  id: string;
  list_id: string;
  name: string;
  is_bought: boolean;
  /** Куплено за чеком: операція й назва товару в ній. */
  bought_tx_id?: string;
  bought_name?: string;
  /** Схожий товар із чека, про який людина ще не відповіла. */
  maybe_tx_id?: string;
  maybe_name?: string;
}

export interface ShoppingOffer {
  product: string;
  store: string;
  date: number;
  price: number;
  /** Ціна за 1 кг чи 1 л, коли розмір відомий. */
  per?: number;
  unit?: string;
}

export interface ShoppingPrice {
  item_id: string;
  total: number;
  currency: string;
  last: ShoppingOffer;
  cheaper?: ShoppingOffer;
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

export const getShoppingPricesApi = async (listId: string): Promise<ShoppingPrice[]> => {
  const { data } = await api.get(`/shopping-lists/${listId}/prices`);
  return Array.isArray(data) ? data : [];
};

// Пункти (додати, відмітити, прибрати) ідуть через чергу: useShoppingActions.
