import api from "./Axios";

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  is_active: boolean;
  is_platform_admin: boolean;
  created_at: number;
  family?: { name: string };
}

/** Хто має доступ до адмін-панелі. */
export type AdminAccess = Pick<AdminUser, "id" | "name" | "email" | "is_active">;

export interface AdminUsersPage {
  users: AdminUser[];
  total: number;
  admins: AdminAccess[];
}

export interface AuditLog {
  id: string;
  admin_id: string;
  action: string;
  entity_type: string;
  entity_id: string;
  /** Назва об'єкта зараз; порожня, якщо його вже немає. */
  entity_name: string;
  /** JSON або порожній рядок. */
  changes: string;
  ip_address: string;
  created_at: string;
  /** Хто це зробив; порожнє, коли увійти не вдалося. */
  admin: { name: string; email: string };
}

export const getAdminUsersApi = async (limit: number, offset: number, search: string) =>
  (await api.get<AdminUsersPage>("/admin/users", { params: { limit, offset, search } })).data;

export const setUserBlockedApi = async (id: string, blocked: boolean) => {
  await api.post(`/admin/users/${id}/block`, { blocked });
};

export const endUserSessionsApi = async (id: string) => {
  await api.post(`/admin/users/${id}/logout`);
};

export const setUserAccessApi = async (id: string, is_platform_admin: boolean) => {
  await api.post(`/admin/users/${id}/role`, { is_platform_admin });
};

/** Одноразове посилання на новий пароль: діє добу. */
export const getPasswordLinkApi = async (id: string) => {
  const { data } = await api.post<{ token: string }>(`/admin/users/${id}/password-link`);
  return `${window.location.origin}/reset-password#${data.token}`;
};

export interface AdminDataAccount {
  id: string;
  name: string;
  owner_name: string;
  currency: string;
  is_synced: boolean;
  deleted_at: number | null;
  operations: number;
  /** Перекази, друга половина яких на іншому рахунку зникне теж. */
  shared_transfers: number;
}

export interface AdminDataSection {
  kind: string;
  total: number;
  /** З них уже видалені в застосунку, але ще є в базі. */
  deleted: number;
}

export interface AdminUserData {
  family: string;
  members: string[];
  accounts: AdminDataAccount[];
  sections: AdminDataSection[];
}

export interface PurgeInput {
  kind: string;
  account_id?: string;
  deleted_only?: boolean;
}

export const getUserDataApi = async (id: string) => (await api.get<AdminUserData>(`/admin/users/${id}/data`)).data;

/** Стирає назавжди; повертає, скільки записів зникло. */
export const purgeUserDataApi = async (id: string, input: PurgeInput) =>
  (await api.post<{ removed: number }>(`/admin/users/${id}/data/purge`, input)).data;

/** accounts — події людей (входи, реєстрації, сім'ї); admin — дії в панелі; порожньо — усе. */
export type AuditKind = "" | "accounts" | "admin";

export const getAuditApi = async (limit: number, offset: number, kind: AuditKind) =>
  (await api.get<{ logs: AuditLog[]; total: number }>("/admin/audit", { params: { limit, offset, kind } })).data;
