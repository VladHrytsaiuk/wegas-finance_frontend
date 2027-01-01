// src/types/index.ts
import type { Account } from "../services/apiAccounts";

// === Base Types ===
export interface BaseEntity {
  id: string;
  created_at: number; // timestamp
  updated_at: number; // timestamp
  deleted_at?: number | null;
}

// === Enums (Based on logic) ===
export type TransactionType =
  | "expense"
  | "income"
  | "transfer"
  | "loan_give"
  | "loan_repay"
  | "debt_take"
  | "debt_repay";
export type Currency = "UAH" | "USD" | "EUR";
export type CounterpartyType = "shop" | "person" | "other";
export type CategoryType = "expense" | "income";

export interface StorageType extends BaseEntity {
  family_id?: string | null;
  name: string;
  slug: string;
  icon: string;
  is_system: boolean;
}

// === Models ===

export interface User extends BaseEntity {
  role_id: string;
  family_id: string;
  name: string;
  email: string;
  avatar_url: string;
}

// Рахунок описано там, де його отримують: другий опис розходився з першим.
export type { Account } from "../services/apiAccounts";

export interface Goal extends BaseEntity {
  family_id: string;
  user_id: string;
  name: string;
  description: string;
  target_amount: number;
  current_amount: number;
  currency: Currency;

  date_start: number;
  date_deadline?: number | null;

  color: string;
  icon: string;
  status: "active" | "paused" | "reached" | "failed";

  photo_url?: string;
  external_link?: string;

  visibility: "public" | "private";
  hidden_from?: string;

  accounts?: Account[];
}

export interface Category extends BaseEntity {
  parent_id: string;
  family_id: string;
  name: string;
  icon: string;
  color: string;
  type: CategoryType;
  global_template_id?: string | null;
}

export interface CounterpartyCategory extends BaseEntity {
  family_id: string;
  name: string;
  type: CounterpartyType;
  icon: string;
  color: string;
  global_template_id?: string | null;
}
export interface CounterpartyBalance {
  counterparty_id: string;
  currency: string;
  balance: number;
}

export interface Counterparty extends BaseEntity {
  family_id: string;
  parent_id: string;
  is_group: boolean;
  name: string;
  type: CounterpartyType;

  category_id?: string | null;
  category?: CounterpartyCategory;

  logo?: string;
  icon: string;
  global_template_id?: string | null;
  is_archived?: boolean;

  hasDebtHistory?: boolean;

  balances: CounterpartyBalance[];
}
export interface Tag extends BaseEntity {
  family_id: string;
  name: string;
  color: string;
}

export interface TransactionItem extends BaseEntity {
  transaction_id: string;
	/** Set only for a row imported from a linked Inbox receipt. */
  receipt_source_id?: string | null;
	category_id?: string | null;
  name: string;
  quantity: number;
  /** Вага чи обʼєм у тисячних (734 — 0,734 кг) та одиниця. */
  weight?: number;
  unit?: string;
  price_per_unit: number;
  total_amount: number;
}

export interface Transaction extends BaseEntity {
  amount: number;
  date: number;
  note: string;
  /** Своя нотатка до операції з банку: там note — опис банку. */
  user_note?: string;
  type: TransactionType;

  currency: string;
  account_id: string;
  family_id: string;
  category_id: string;
  user_id: string;
  counterparty_id: string;

  transfer_related_id?: string | null;
  is_forgiveness?: boolean;

  asset_id?: string | null;
  mileage?: number;
  /** Планове ТО авто. */
  is_service?: boolean;
  /** Заправка: літри й чи повний бак. */
  liters?: number | null;
  full_tank?: boolean;

  /** Від мене вміст поки сховано: видно лише суму. */
  surprise?: boolean;
  /** Для кого сюрприз (id через кому) і день, коли він відкриється. */
  surprise_for?: string;
  surprise_until?: string;

  asset?: Asset;

  account?: Account;
  category?: Category;
  counterparty?: Counterparty;
  items?: TransactionItem[];
  tags?: Tag[];
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  page_size: number;
}

export interface CreateAssetOnFlyInput {
  name: string;
  type: string;
  serial_number: string;
  warranty_end: number;
  note: string;
}

// 🔥 НОВА МОДЕЛЬ ДОКУМЕНТА
export interface AssetDocument extends BaseEntity {
  asset_id: string;
  name: string;
  path: string;
  file_type: string;
  size: number;
}

export interface Asset {
  id: string;
  /** Власник. */
  user_id?: string;
  name: string;
  type: string;

  // Базові
  price: number;
  currency: string;
  /** Ринкова вартість, яку вказала людина; 0 — не вказана. */
  current_price: number;
  current_price_at?: number;
  /** Рахує сервер: ціна мінус знос і вартість, яку показуємо зараз. */
  book_value?: number;
  current_value?: number;
  /** Строк служби, місяців. */
  estimated_life?: number;
  purchase_date: number;
  warranty_end?: number;
  serial_number?: string;
  note?: string;

  // Продаж і підрахунки бекенда (стара сторінка їх не показувала)
  is_sold?: boolean;
  sold_price?: number;
  sold_date?: number | null;
  /** Дохід, записаний разом із продажем. */
  sale_transaction_id?: string;
  /** Операція з чеком, за якою додали актив. */
  purchase_transaction_id?: string;
  /** «Можна продати». */
  for_sale?: boolean;
  stats?: {
    total_expenses: number;
    total_income: number;
    tco: number;
    current_value: number;
  };

  // Фото
  photo?: string;
  photos?: { id: string; path: string }[];

  // 🔥 ДОКУМЕНТИ
  documents?: AssetDocument[];

  // --- 🚗 Auto ---
  vin_code?: string;
  mileage?: number;
  initial_mileage?: number;
  insurance_expiry?: number;
  last_service_date?: number;
  last_service_mileage?: number;
  service_interval_km?: number;
  service_interval_months?: number;

  // --- 🏠 Real Estate ---
  address?: string;
  area?: number;
  cadastral_num?: string;
}

export interface UtilityMeter extends BaseEntity {
  family_id: string;

  asset_id?: string | null;
  asset?: Asset;

  counterparty_id?: string | null;
  counterparty?: Counterparty;

  name: string;
  personal_account: string;
  type: string;
  unit: string;

  tariff: number;
  currency: string;
  /** Двозонний: tariff — день, tariff_night — ніч. */
  two_zone?: boolean;
  tariff_night?: number;
  /** Копійки за місяць: доставка додається, субсидія віднімається. */
  fixed_fee?: number;
  subsidy?: number;

  last_reading_date?: number;
  last_reading_value?: number;
  last_reading_night?: number | null;
  new_asset?: CreateAssetOnFlyInput | null;
}

export interface UtilityReading extends BaseEntity {
  meter_id: string;
  date: number;
  value: number;

  diff: number;
  tariff_at_date: number;
  calculated_cost: number;

  value_night?: number | null;
  diff_night?: number;
  tariff_night?: number;
  /** Скільки доставки й субсидії враховано в нарахуванні. */
  fixed_fee?: number;
  subsidy?: number;
  /** Лише для нового показника: цього разу сума інша, ніж у лічильнику. */
  fixed_fee_now?: number;
  subsidy_now?: number;

  is_paid: boolean;

  transaction_id?: string;
  payment_transaction_id?: string;
}

export interface UtilityGlobalStat {
  month: string;
  data: Record<string, number>;
}

export interface UtilityMeterStat {
  month: string;
  total_consumption: number;
  total_cost: number;
  avg_tariff: number;
}

export interface BankConnection extends BaseEntity {
  user_id: string;
  family_id: string;
  provider: "monobank";
  is_active: boolean;
  last_sync_at?: number;
}

export interface MonobankAccountInfo {
  id: string;
  sendId: string;
  currencyCode: number;
  cashbackType: string;
  balance: number;
  type: string;
  maskedPan: string[];
  iban: string;
}

export interface SyncProgress {
  status: "idle" | "loading" | "syncing" | "success" | "error";
  current_count: number;
  total_months: number;
  message?: string;
}

export interface WishlistItem {
  id: string;
  user_id: string;
  group_id?: string | null;

  name: string;
  url?: string;
  price?: number;
  currency?: string;

  priority: number;
  status: "planning" | "bought";
  visibility: "public" | "private";
  hidden_from?: string;

  photo_url?: string;

  /** Ціль, на якій збирають на це бажання; є лише в тих, хто її бачить. */
  goal_id?: string | null;
  goal?: { id: string; name: string } | null;

  reserved_by?: string | null;

  created_at?: string;
}

export interface WishlistGroup {
  id: string;
  user_id: string;
  name: string;
  color: string;
  icon: string;
  visibility: "public" | "private" | "hidden";
  hidden_from?: string;
}
