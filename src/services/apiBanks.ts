import api from "./Axios";

// Спільний список банків: для карток і рахунків в інвестиціях. Веде адміністратор.

export interface Bank {
  id: string;
  /** Те, що записано в bank_name картки. Ніколи не змінюється. */
  code: string;
  name: string;
  /** data:image/… або порожньо: тоді вбудований логотип, якщо він є. */
  logo: string;
  is_archived: boolean;
}

export type BankInput = Pick<Bank, "name" | "logo">;

/** Разом з архівними: у наявних карток лишаються назва й логотип. */
export const getBanksApi = async () => (await api.get<Bank[]>("/banks")).data;

export const saveBankApi = async (input: BankInput, id?: string) =>
  (id ? await api.put<Bank>(`/admin/banks/${id}`, input) : await api.post<Bank>("/admin/banks", input)).data;

export const archiveBankApi = async (id: string) => {
  await api.delete(`/admin/banks/${id}`);
};

export const restoreBankApi = async (id: string) => {
  await api.post(`/admin/banks/${id}/restore`);
};
