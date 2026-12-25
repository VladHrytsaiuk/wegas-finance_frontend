import { BANK_SKINS } from "../components/accounts/bankSkins";
import type { Bank } from "../services/apiBanks";

// Який банк у рахунку і який у банку логотип. Список веде адміністратор, а для
// семи найпоширеніших логотипи є в застосунку (public/banks).

interface AccountLike {
  type?: string;
  bank_name?: string;
  icon?: string;
}

const BUILT_IN: { code: string; name: string; logo: string; like: RegExp }[] = [
  { code: "monobank", name: "monobank", logo: "icon_monobank", like: /mono|моно/i },
  { code: "privat", name: "ПриватБанк", logo: "icon_privatbank", like: /privat|приват/i },
  { code: "oschad", name: "Ощадбанк", logo: "icon_oschadbank", like: /oschad|ощад/i },
  { code: "pumb", name: "ПУМБ", logo: "icon_pumb", like: /pumb|пумб/i },
  { code: "raiffeisen", name: "Райффайзен Банк", logo: "icon_raiffeisen", like: /raif|райф/i },
  { code: "ukrsib", name: "UKRSIBBANK", logo: "icon_ukrsib", like: /ukrsib|укрсиб/i },
  { code: "sense", name: "Sense Bank", logo: "icon_sense", like: /sense|сенс/i },
];

/** Поки сервер не віддав список (старий бекенд чи немає звʼязку). */
export const BUILT_IN_BANKS: Bank[] = BUILT_IN.map(({ code, name }) => ({ id: code, code, name, logo: "", is_archived: false }));

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Банк за кодом чи назвою. Старі записи («privatbank», «Mono») впізнаємо за частиною слова. */
export function findBank(banks: Bank[], name?: string): Bank | undefined {
  if (!name?.trim()) return undefined;
  const exact = banks.find((b) => same(b.code, name)) ?? banks.find((b) => same(b.name, name));
  if (exact) return exact;
  const code = BUILT_IN.find((b) => b.like.test(name))?.code;
  return code ? banks.find((b) => b.code === code) : undefined;
}

export const bankLogoOf = (bank?: Bank): string | null => bank?.logo || BUILT_IN.find((b) => b.code === bank?.code)?.logo || null;

/** Логотип банку для картки або null: тоді звичайна іконка. */
export function bankLogo(account: AccountLike, banks: Bank[]): string | null {
  if (account.type !== "card") return null;
  return bankLogoOf(findBank(banks, account.bank_name) ?? findBank(banks, account.icon && BANK_SKINS[account.icon]?.bankId));
}
