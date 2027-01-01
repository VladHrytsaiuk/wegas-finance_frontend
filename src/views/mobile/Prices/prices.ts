import type { PriceItem } from "../../../services/apiPrices";

const number = (value: number, digits: number) => value.toLocaleString("uk-UA", { maximumFractionDigits: digits });

/** «+9,9%», «−3%», «0%». */
export const changeText = (change: number) => `${change > 0 ? "+" : change < 0 ? "−" : ""}${number(Math.abs(change), 1)}%`;

/** Розмір упаковки: 0,9 кг — «900 г». */
export function sizeText(size: number, unit: string) {
  if (size < 1 && unit === "кг") return `${number(size * 1000, 0)}\u00a0г`;
  if (size < 1 && unit === "л") return `${number(size * 1000, 0)}\u00a0мл`;
  return `${number(size, 3)}\u00a0${unit}`;
}

/** «900 г → 850 г», коли упаковка стала іншою. */
export function packChange({ was_size: was, now_size: now, unit }: PriceItem) {
  return unit && was && now && was !== now ? `${sizeText(was, unit)} → ${sizeText(now, unit)}` : "";
}

/** «за кг» для вагового. */
export const perText = (item: PriceItem) => (item.weighed && item.unit ? ` за\u00a0${item.unit}` : "");
