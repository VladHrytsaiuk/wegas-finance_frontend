import api from "./Axios"; // Твій налаштований axios instance

export interface ImportPreviewTransaction {
  date: number;
  amount: number;
  description: string;
  counterparty_name: string;
  /** Кого впізнав сервер. */
  counterparty_id?: string;
  /** Назва з виписки й ключ, однаковий для тієї самої людини чи магазину. */
  bank_name?: string;
  bank_key?: string;
  /** Схоже на цього контрагента, але певності немає. */
  counterparty_guess?: string;
  type: "income" | "expense" | "transfer";
	transfer_direction?: "in" | "out";
  predicted_category: string;
  is_duplicate: boolean;
  // 👇 ОБОВ'ЯЗКОВО ДОДАЙ ЦІ ДВА РЯДКИ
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
export interface ImportPreviewResponse {
  transactions: ImportPreviewTransaction[];
  /** Банк, за яким файл розібрано (визначений бекендом за вмістом). */
  bank_type?: "monobank" | "privatbank" | "oschadbank" | "table";
  /** Формат незнайомий: операцій ще немає, спершу треба вказати колонки. */
  table?: StatementTable;
  /** Рядки, у яких не прочитали суму, і рядки в іншій валюті. */
  unread?: number;
  other_currency?: number;
  /** Обраний банк не збігся з файлом — використано визначений. */
  bank_corrected?: boolean;
  /** Загальна категорія («Інше») для кожного типу операцій. */
  general_categories?: Record<string, string>;
}

/** Що в якій колонці. Без columns сервер здогадається сам за рядком назв header. */
export interface StatementMapping {
  header: number;
  columns?: Record<string, number>;
  /** Слова з колонки напрямку. */
  types?: Record<string, string>;
  /** Що означає сума без мінуса. */
  positive?: string;
}

export interface StatementTable extends StatementMapping {
  columns: Record<string, number>;
  rows: string[][];
  words: Record<string, string[]>;
  signed: number[];
}

export interface ExistingTransactionDB {
  id: string;
  date: number;
  amount: number;
  note: string;
  category?: { name: string };
  counterparty?: { name: string };
  type: string;
}

export const uploadBankStatementApi = async (
  accountId: string,
  bankType: string,
  file: File,
  mapping?: StatementMapping,
) => {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("account_id", accountId);
  formData.append("bank_type", bankType);
  if (mapping) formData.append("mapping", JSON.stringify(mapping));

  const response = await api.post<ImportPreviewResponse>(
    "/import/upload",
    formData,
    {
      headers: {
        // Явно вказуємо undefined, щоб Axios сам згенерував multipart boundary
        "Content-Type": undefined,
      },
    },
  );
  return response.data;
};

/** Що за виписка: банк, картки з файлу й рахунок, якщо він однозначний. */
export interface DetectedStatement {
  bank_type: string;
  cards: string[];
  /** Банк показав лише дві останні цифри картки (Ощадбанк). */
  card_ends?: string[];
  /** Порожньо — треба спитати. */
  account_id: string;
  suggested: string[];
}

export const detectStatementApi = async (file: File): Promise<DetectedStatement> => {
  const data = new FormData();
  data.append("file", file);
  const response = await api.post<DetectedStatement>("/import/detect", data, { headers: { "Content-Type": undefined } });
  return response.data;
};
