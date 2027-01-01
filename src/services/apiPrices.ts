import { isAxiosError } from "axios";

import api from "./Axios";

/** Один товар: ціни за упаковку, вагового — за кілограм чи літр. */
export interface PriceItem {
  name: string;
  category_id: string;
  was: number;
  now: number;
  weighed?: boolean;
  unit?: string;
  /** Розмір упаковки в unit. Різні — зміну пораховано за ту саму кількість. */
  was_size?: number;
  now_size?: number;
  change: number;
  spent: number;
  before: number;
  points: { date: number; store: string; price: number }[];
}

export interface PriceReport {
  currency: string;
  /** З чим порівняно; 0 — ще немає з чим. */
  months: number;
  spans: number[];
  spent: number;
  before: number;
  /** Усі товари з чеків за останні три місяці. */
  receipts: number;
  official: number | null;
  /** Останній місяць, за який є офіційні дані: 2026-11. */
  official_to?: string;
  change: number;
  categories: { id: string; spent: number; before: number; change: number }[];
  items: PriceItem[];
}

/** null: сервер ще старий і цін не порівнює. */
export async function getPricesApi(months?: string): Promise<PriceReport | null> {
  try {
    const { data } = await api.get<PriceReport>("/dashboard/prices", { params: { months } });
    return data;
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 404) return null;
    throw error;
  }
}
