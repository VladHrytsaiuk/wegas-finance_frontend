import api from "./Axios";

export const getAdminStatusApi = async () => (await api.get<{ status: string }>("/admin/status")).data;

/** Розділи загального довідника. Назва збігається з адресою на сервері. */
export type CatalogKind = "categories" | "counterparty-categories" | "counterparties";

export interface CatalogRecord {
  id: string;
  name: string;
  type: string;
  icon?: string;
  color?: string;
  logo?: string;
  system_key?: string;
  /** Батьківська категорія (лише категорії). */
  parent_id?: string | null;
  /** Група (лише контрагенти). */
  category_id?: string | null;
  usage_count?: number;
  is_archived?: boolean;
}

export type CatalogInput = Pick<CatalogRecord, "name" | "type" | "icon" | "color" | "logo" | "parent_id" | "category_id">;

export const getCatalogApi = async (kind: CatalogKind) =>
  (await api.get<CatalogRecord[]>(`/admin/catalog/${kind}`)).data;

export const saveCatalogApi = async (kind: CatalogKind, input: CatalogInput, id?: string) =>
  (id
    ? await api.put<CatalogRecord>(`/admin/catalog/${kind}/${id}`, input)
    : await api.post<CatalogRecord>(`/admin/catalog/${kind}`, input)
  ).data;

export const archiveCatalogApi = async (kind: CatalogKind, id: string) => {
  await api.delete(`/admin/catalog/${kind}/${id}`);
};

export const restoreCatalogApi = async (kind: CatalogKind, id: string) => {
  await api.post(`/admin/catalog/${kind}/${id}/restore`);
};
