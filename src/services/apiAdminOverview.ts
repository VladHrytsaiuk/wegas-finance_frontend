import api from "./Axios";

export interface AdminOverviewStats {
  total_users: number;
  total_families: number;
  total_transactions: number;
  total_inbox_entries: number;
  new_users_7_days: number;
  inbox_parse_errors: number;
  failed_monobank: number;
  maintenance_mode: boolean;
}

export const getAdminStatsApi = async () => (await api.get<AdminOverviewStats>("/admin/overview/stats")).data;

export const setMaintenanceApi = async (enabled: boolean) =>
  (await api.post<{ maintenance_mode: boolean }>("/admin/maintenance", { enabled })).data;
