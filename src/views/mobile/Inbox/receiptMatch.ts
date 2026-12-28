import { plural } from "../../../mobile/plural";
import type { Account } from "../../../services/apiAccounts";

// Чим чек схожий на операцію: час і цифри картки.

export const HOUR = 3_600_000;

/** «різниця 3 хв», «різниця 5 год»: наскільки операція далеко від чека. */
export function apart(a: number, b: number) {
  const diff = Math.abs(a - b);
  if (diff < 60_000) return "той самий час";
  if (diff < HOUR) return `різниця ${Math.round(diff / 60_000)} хв`;
  if (diff < 24 * HOUR) return `різниця ${Math.round(diff / HOUR)} год`;
  const days = Math.round(diff / (24 * HOUR));
  return `різниця ${days} ${plural(days, "день", "дні", "днів")}`;
}

/** Останні цифри всіх карток рахунку, разом із номерами з Apple Pay. */
export const accountDigits = (account?: Pick<Account, "card_number" | "card_numbers">) => [
  ...new Set([account?.card_number, ...(account?.card_numbers ?? [])].map((n) => (n ?? "").replace(/\D/g, "").slice(-4)).filter((n) => n.length === 4)),
];

export const maskDigits = (mask?: string) => (mask ?? "").replace(/\D/g, "").slice(-4);
