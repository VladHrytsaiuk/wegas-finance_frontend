import { differenceInCalendarDays, format, parseISO } from "date-fns";
import { uk } from "date-fns/locale";

import type { AssetClass, OperationType } from "../../../services/apiInvest";
import { CURRENCY_SYMBOLS } from "../../../utils/currency";
import { balanceText } from "../../../utils/privacy";
import { inMonthName } from "../../../mobile/months";

// Як показуємо числа й дати в інвестиціях. Сервер рахує точно, тут — лише вигляд.

const NBSP = "\u00a0";
const MINUS = "\u2212";
const sign = (currency: string) => ({ GBP: "£", PLN: "zł", CHF: "₣" })[currency] ?? CURRENCY_SYMBOLS[currency] ?? currency;

const digits = (value: number, min: number, max: number) =>
  value.toLocaleString("uk-UA", { minimumFractionDigits: min, maximumFractionDigits: max }).replace("-", MINUS);

type Value = string | number | null | undefined;
const numberOf = (value: Value) => Number(value ?? 0) || 0;

/** Скільки чогось є чи зароблено, без копійок; ховається разом із залишками: «597 523 ₴». Дрібну показуємо з копійками, бо вони в ній і є сутью. */
export function money(value: Value, currency: string) {
  const n = numberOf(value);
  const small = Math.abs(n) < 100 && Math.abs(n % 1) > 0.004;
  return balanceText(`${digits(small ? n : Math.round(n) || 0, small ? 2 : 0, small ? 2 : 0)}${NBSP}${sign(currency)}`);
}

/** Точна сума операції: «1 012,50 ₴», «500 ₴». */
export function exact(value: Value, currency: string) {
  const n = numberOf(value);
  return `${digits(n, Math.abs(n % 1) > 0.004 ? 2 : 0, 2)}${NBSP}${sign(currency)}`;
}

/** Зміна зі знаком: «+4 270 ₴», «−120 ₴». */
export function signed(value: Value, currency: string, show = money) {
  const n = numberOf(value);
  return n > 0 ? `+${show(n, currency)}` : show(n, currency);
}

/** Ціна: дрібні монети коштують частки цента, тож лишаємо значущі цифри. */
export function price(value: Value, currency: string) {
  const n = numberOf(value);
  if (n !== 0 && Math.abs(n) < 1) return `${n.toLocaleString("uk-UA", { maximumSignificantDigits: 4 })}${NBSP}${sign(currency)}`;
  return exact(n, currency);
}

export function quantity(value: Value, unit = "") {
  const n = numberOf(value);
  const text = digits(n, 0, Math.abs(n) >= 1000 ? 2 : 8);
  return unit ? `${text}${NBSP}${sign(unit)}` : text;
}

/** Скільки активу є: «5 шт», «0,15 ETH», депозит — сумою. */
export const amountHeld = (h: { quantity: string; unit: string; kind: string; currency: string }) =>
  h.kind === "deposit" || h.kind === "cash" ? balanceText(exact(h.quantity, h.currency)) : balanceText(quantity(h.quantity, h.unit));

export const percent = (value: Value, max = 1) => `${digits(numberOf(value), 0, max)}%`;
export const signedPercent = (value: Value) => {
  const n = numberOf(value);
  return `${n > 0 ? "+" : ""}${percent(n)}`;
};

/** Дохідність у валюті показу. Старий сервер знає лише гривню й долар: євро тоді не показуємо. */
export const yearly = <T,>(currency: string, own: T | null | undefined, uah: T | null, usd: T | null): T | null =>
  own !== undefined ? own : currency === "UAH" ? uah : currency === "USD" ? usd : null;

export const isZero = (value: Value) => Math.abs(numberOf(value)) < 0.005;
export const isNegative = (value: Value) => numberOf(value) <= -0.005;

export const currencySign = sign;

const date = (day: string) => parseISO(day);

/** «25 грудня», а не цього року — «25 грудня 2025». */
export const dayText = (day: string) => {
  if (!day) return "";
  const d = date(day);
  return format(d, d.getFullYear() === new Date().getFullYear() ? "d MMMM" : "d MMMM yyyy", { locale: uk });
};
export const shortDay = (day: string) => {
  if (!day) return "";
  const d = date(day);
  return format(d, d.getFullYear() === new Date().getFullYear() ? "d MMM" : "d MMM yyyy", { locale: uk }).replace(".", "");
};
export const monthText = (month: string) => {
  const d = date(`${month}-01`);
  const text = format(d, d.getFullYear() === new Date().getFullYear() ? "LLLL" : "LLLL yyyy", { locale: uk });
  return text.charAt(0).toUpperCase() + text.slice(1);
};
export const today = () => format(new Date(), "yyyy-MM-dd");
export const daysTo = (day: string) => differenceInCalendarDays(date(day), new Date());
export const timeText = (ms: number) => format(new Date(ms), "d MMM, HH:mm", { locale: uk }).replace(".", "");

/** Колір виду активу сталий: облігації завжди сині, акції завжди помаранчеві. */
export const CLASS_COLOR: Record<AssetClass, string> = {
  bonds: "var(--m-asset-1)",
  stocks: "var(--m-asset-2)",
  cash: "var(--m-asset-3)",
  deposits: "var(--m-asset-4)",
  funds: "var(--m-asset-5)",
  metals: "var(--m-asset-6)",
  crypto: "var(--m-asset-7)",
  property: "var(--m-asset-8)",
  other: "var(--m-chart-before)",
};
export const classColor = (key: string) => CLASS_COLOR[key as AssetClass] ?? "var(--m-chart-before)";
/** Кольори інших розрізів: за порядком, від сьомого — сірий. */
export const sliceColor = (index: number) => (index < 6 ? `var(--m-asset-${index + 1})` : "var(--m-switch-off)");

const regions = new Intl.DisplayNames("uk", { type: "region" });
export function countryName(code: string) {
  if (!code || code === "?" || !/^[A-Z]{2}$/.test(code)) return code && code.length > 2 ? code : "Без країни";
  return regions.of(code) ?? code;
}

const CURRENCY_NAMES: Record<string, string> = { UAH: "Гривня", USD: "Долар", EUR: "Євро", GBP: "Фунт", PLN: "Злотий", CHF: "Франк" };
export const currencyName = (code: string) => CURRENCY_NAMES[code] ?? code;

export const PRICE_SOURCE: Record<string, string> = {
  nbu: "НБУ",
  rate: "курс НБУ",
  coingecko: "CoinGecko",
  twelvedata: "Twelve Data",
  finnhub: "Finnhub",
  broker: "брокер",
  manual: "вказали ви",
  deal: "остання операція",
  cost: "ціна купівлі",
  schedule: "графік виплат",
  accrual: "ставка депозиту",
};

export const SOURCE_NAME: Record<string, string> = {
  manual: "Вручну",
  file: "З файлу",
  ibkr: "Interactive Brokers",
  binance: "Binance",
  whitebit: "WhiteBIT",
  bybit: "Bybit",
  btc: "Bitcoin",
  eth: "Ethereum",
  tron: "TRON",
};

/** «у січні 2030». */
export const inMonth = (day: string) => {
  const d = date(day);
  return `${inMonthName(d.getMonth())} ${d.getFullYear()}`;
};

export const PAYOUT_NAME: Record<string, string> = {
  coupon: "Купон",
  redemption: "Погашення",
  dividend: "Дивіденди",
  interest: "Відсотки",
};

export const ACCOUNT_KIND = { bank: "Банк", broker: "Брокер", exchange: "Криптобіржа", wallet: "Гаманець", other: "Інше місце" };

export const isPayout = (type: OperationType) => type === "coupon" || type === "dividend" || type === "interest";
