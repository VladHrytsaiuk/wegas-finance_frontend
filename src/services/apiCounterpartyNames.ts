import api from "./Axios";

/** «Як пише банк»: за цими назвами застосунок впізнає контрагента. */
export interface BankName {
  id: string;
  name: string;
  counterparty_id: string;
  /** З загального довідника: сімʼя її не прибирає. */
  shared?: boolean;
}

export interface UnknownBankName {
  name: string;
  count: number;
  last_date: number;
  similar?: boolean;
}

export interface NamesAnswer {
  counterparty_id: string;
  remembered: BankName[];
  previous_id?: string;
  /** Скільки старих операцій із цими назвами досі без контрагента. */
  waiting: number;
  names: string[];
}

export const getBankNamesApi = async (counterpartyId: string, name: string) =>
  (await api.get<{ names: BankName[]; unknown: UnknownBankName[] }>("/counterparty-names", { params: { counterparty_id: counterpartyId, name } })).data;

export const rememberNamesApi = async (counterpartyId: string, names: string[], move = false) =>
  (await api.post<NamesAnswer>("/counterparty-names", { counterparty_id: counterpartyId, names, move })).data;

export const forgetNameApi = async (id: string) => {
  await api.delete(`/counterparty-names/${id}`);
};

/** Поставити контрагента в старих операціях; повертає їхні номери. */
export const assignCounterpartyApi = async (counterpartyId: string, target: { names?: string[]; ids?: string[] }) =>
  (await api.post<{ ids: string[] }>("/counterparty-names/assign", { counterparty_id: counterpartyId, ...target })).data.ids;

export const unassignCounterpartyApi = async (counterpartyId: string, ids: string[]) => {
  await api.post("/counterparty-names/assign", { counterparty_id: counterpartyId, ids, undo: true });
};

export const guessCounterpartyApi = async (transactionId: string) =>
  (await api.get<{ counterparty_id: string }>(`/transactions/${transactionId}/counterparty-guess`)).data.counterparty_id ?? "";

export const getCatalogNamesApi = async (counterpartyId: string) =>
  (await api.get<{ names: BankName[] }>(`/admin/catalog/counterparties/${counterpartyId}/names`)).data;

export const addCatalogNamesApi = async (counterpartyId: string, names: string[]) => {
  await api.post(`/admin/catalog/counterparties/${counterpartyId}/names`, { names });
};

export const forgetCatalogNameApi = async (id: string) => {
  await api.delete(`/admin/catalog/counterparty-names/${id}`);
};
