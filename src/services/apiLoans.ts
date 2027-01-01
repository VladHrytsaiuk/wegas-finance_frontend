import { isAxiosError } from "axios";

import api from "./Axios";

export type LoanKind = "loan" | "installment";
export type EarlyEffect = "term" | "payment";

export interface LoanInput {
  name: string;
  kind: LoanKind;
  principal: number;
  /** % річних на залишок. */
  rate: number;
  /** % на місяць від початкової суми. */
  fee_rate: number;
  upfront_fee: number;
  /** annuity — однакові платежі, equal — однакова частка боргу. */
  method: "annuity" | "equal";
  months: number;
  /** "2027-01-31" */
  first_date: string;
  account_id: string;
  category_id: string;
  counterparty_id: string;
  family: boolean;
  /** Записувати платежі без людини. */
  auto: boolean;
}

export interface LoanRow {
  n: number;
  date: string;
  payment: number;
  principal: number;
  interest: number;
  fee: number;
  balance: number;
}

export interface LoanEarly {
  id: string;
  date: string;
  amount: number;
  effect: EarlyEffect;
  transaction_id: string;
}

export interface Loan extends LoanInput {
  id: string;
  currency: string;
  template_id: string;
  early: LoanEarly[];
  paid: number;
  total: number;
  /** Залишок боргу. */
  left: number;
  /** Скільки ще віддати з відсотками й комісіями. */
  left_pay: number;
  next_date: string;
  next_payment: number;
  end_date: string;
  /** Переплата за весь строк. */
  cost: number;
  /** Скільки переплати прибрали дострокові погашення. */
  saved: number;
  closed: boolean;
  rows?: LoanRow[];
}

export interface EarlyInput {
  amount: number;
  date: string;
  effect: EarlyEffect;
  /** Записати витрату з рахунку кредиту. */
  record: boolean;
}

/** null — сервер кредитів ще не знає. */
export const getLoansApi = async (): Promise<Loan[] | null> => {
  try {
    return (await api.get<Loan[]>("/loans")).data;
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 404) return null;
    throw error;
  }
};

export const getLoanApi = async (id: string) => (await api.get<Loan>(`/loans/${id}`)).data;

export const previewLoanApi = async (input: LoanInput) => (await api.post<Loan>("/loans/preview", input)).data;

export const saveLoanApi = async (input: LoanInput, id?: string) =>
  (await (id ? api.put<Loan>(`/loans/${id}`, input) : api.post<Loan>("/loans", input))).data;

export const deleteLoanApi = async (id: string) => {
  await api.delete(`/loans/${id}`);
};

/** dry — лише порахувати, що зміниться. */
export const earlyLoanApi = async (id: string, input: EarlyInput, dry = false) =>
  (await api.post<Loan>(`/loans/${id}/early`, input, { params: dry ? { dry: 1 } : undefined })).data;

export const cancelEarlyApi = async (id: string, earlyId: string) => (await api.delete<Loan>(`/loans/${id}/early/${earlyId}`)).data;
