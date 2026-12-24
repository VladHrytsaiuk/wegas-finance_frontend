// Умови стрічки операцій на ПК.

export type OperationSort = "date-desc" | "date-asc" | "amount-desc" | "amount-asc";

export const SORTS: { value: OperationSort; label: string }[] = [
  { value: "date-desc", label: "Спочатку нові" },
  { value: "date-asc", label: "Спочатку старі" },
  { value: "amount-desc", label: "Спочатку більші суми" },
  { value: "amount-asc", label: "Спочатку менші суми" },
];

export interface OperationFilters {
  accounts: string[];
  categories: string[];
  counterparties: string[];
  min: string;
  max: string;
  sort: OperationSort;
}

export const EMPTY_FILTERS: OperationFilters = {
  accounts: [],
  categories: [],
  counterparties: [],
  min: "",
  max: "",
  sort: "date-desc",
};
