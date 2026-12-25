import api from "./Axios";
import type { TransactionListItem } from "../hooks/Transactions/useTransactionItem";

export interface ExportParams {
  from: number;
  to: number;
  accountIds?: string[];
  categoryIds?: string[];
  counterpartyIds?: string[];
  userIds?: string[];
  /** expense, income, transfer (обидва напрямки), debt (усі борги). */
  type?: string[];
}

export interface ExportAccount {
  id: string;
  name: string;
  currency: string;
  bank_name?: string;
  card_number?: string;
  /** Залишки є лише в повній виписці, без фільтрів за категорією, людиною тощо. */
  opening?: number;
  closing?: number;
}

export type ExportRow = TransactionListItem & { user_name?: string };

export interface ExportData {
  accounts: ExportAccount[];
  /** Від нових до старих. */
  rows: (Omit<ExportRow, "tags"> & { tags?: string[] })[];
}

export const getExportData = async (params: ExportParams): Promise<ExportData> => {
  const { data } = await api.get<ExportData>("/export/transactions", { params });
  return data;
};

export const getExportBackup = async (): Promise<Blob> => {
  const response = await api.get("/export/backup", { responseType: "blob" });
  return response.data;
};
