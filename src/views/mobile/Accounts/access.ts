import type { AccountVisibility } from "../../../services/apiAccounts";

// Хто, крім власника, бачить рахунок.

export const ACCESS: { value: AccountVisibility; label: string; text: string }[] = [
  { value: "", label: "Уся родина", text: "Рахунок, залишок і всі операції" },
  { value: "sum", label: "Видно лише суму", text: "Рахунок і залишок, без операцій і статистики" },
  { value: "private", label: "Лише я", text: "Решта родини про рахунок не знає" },
];

export const ACCESS_NOTE: Record<Exclude<AccountVisibility, "">, string> = {
  sum: "родина бачить лише суму",
  private: "бачите лише ви",
};
