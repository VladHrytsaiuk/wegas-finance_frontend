import api from "./Axios";
import type { InvestAccountKind, InvestCurrency } from "./apiInvest";

// Спільний список банків, брокерів, бірж і гаманців. Веде адміністратор.

export interface InvestPlace {
  id: string;
  name: string;
  kind: Exclude<InvestAccountKind, "other">;
  currency: InvestCurrency;
  track_cash: boolean;
  /** data:image/… або порожньо. */
  logo: string;
  is_archived: boolean;
}

export type InvestPlaceInput = Pick<InvestPlace, "name" | "kind" | "currency" | "track_cash" | "logo">;

export const getInvestPlacesApi = async () => (await api.get<InvestPlace[]>("/invest/places")).data;

export const getAdminPlacesApi = async () => (await api.get<InvestPlace[]>("/admin/invest-places")).data;

export const savePlaceApi = async (input: InvestPlaceInput, id?: string) =>
  (id
    ? await api.put<InvestPlace>(`/admin/invest-places/${id}`, input)
    : await api.post<InvestPlace>("/admin/invest-places", input)
  ).data;

export const archivePlaceApi = async (id: string) => {
  await api.delete(`/admin/invest-places/${id}`);
};

export const restorePlaceApi = async (id: string) => {
  await api.post(`/admin/invest-places/${id}/restore`);
};
