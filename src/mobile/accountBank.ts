import { BANK_SKINS } from "../components/accounts/bankSkins";
import type { Bank } from "../services/apiBanks";
import { useBanks } from "../hooks/useBanks";
import { findBank } from "./bankLogo";

interface AccountLike {
  name: string;
  type?: string;
  bank_name?: string;
  icon?: string;
}

/**
 * Банк картки, якщо з назви рахунку його не видно: «Універсальна євро» буває в кількох
 * банках, а в «Чорна monobank» повторювати нема чого.
 */
export function accountBank(account: AccountLike | undefined, banks: Bank[]): string {
  const raw = account?.bank_name?.trim();
  if (!account || account.type !== "card") return "";
  // Той самий банк, чий логотип стоїть на плитці рахунку.
  const bank = findBank(banks, raw) ?? findBank(banks, account.icon && BANK_SKINS[account.icon]?.bankId);
  const name = bank?.name ?? (raw === "other" ? "" : raw);
  if (!name) return "";
  const said = account.name.toLowerCase().includes(name.toLowerCase()) || (!!bank && findBank(banks, account.name)?.code === bank.code);
  return said ? "" : name;
}

/** Та сама назва для багатьох рахунків одразу. */
export function useAccountBank() {
  const banks = useBanks();
  return (account: AccountLike | undefined) => accountBank(account, banks);
}

/** Одним рядком: «Універсальна євро · ПриватБанк». */
export function useAccountLabel() {
  const bankOf = useAccountBank();
  return (account: AccountLike) => [account.name, bankOf(account)].filter(Boolean).join(" · ");
}
