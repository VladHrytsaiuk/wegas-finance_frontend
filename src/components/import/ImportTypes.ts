export interface ExistingTransactionDB {
  id: string;
  amount: number;
  date: number;
  note: string;
  type: string;
  // 🔥 ВИПРАВЛЕНО: маленькі літери, бо JSON з бекенду приходить як "category"
  category?: { name: string };
  counterparty?: { name: string };
}

export interface ImportPreviewTransaction {
  date: number;
  amount: number;
  description: string;
  counterparty_name: string;
  type: "income" | "expense" | "transfer";
	transfer_direction?: "in" | "out";
  predicted_category: string;
  mcc?: string;
  is_duplicate: boolean;
  is_potential_duplicate?: boolean;
  match_reason?: string;
  existing_transaction?: ExistingTransactionDB;
  /** Схоже на переказ між своїми рахунками чи обмін валют. */
  own_transfer?: boolean;
  /** Магазин не впізнано: категорія загальна («Інше») або порожня. */
  category_unsure?: boolean;
  target_account_id?: string;
  /** Сума на другому рахунку, коли там інша валюта. */
  target_amount?: number;
  /** Друга половина переказу вже є в базі: імпорт звʼяже з нею. */
  pair_transaction_id?: string;
  pair_date?: number;
}

export interface ExtendedTransaction extends ImportPreviewTransaction {
  category_id?: string;
  counterparty_id?: string;
  /** Назва з виписки й ключ, однаковий для тієї самої людини чи магазину. */
  bank_name?: string;
  bank_key?: string;
  counterparty_guess?: string;
  /** Додати в контрагенти під час імпорту (один раз на всі рядки з цією назвою). */
  new_counterparty?: { name: string; type: "shop" | "person" | "other" };
}
