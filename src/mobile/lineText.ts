import { formatMoney } from "../utils/helpers";

export interface PricedLine {
  quantity: number;
  /** Ціна за одиницю, копійки. */
  price: number;
  /** Сума рядка, копійки. */
  total: number;
  /** Вага чи обʼєм у тисячних: 734 — це 0,734 кг. */
  weight?: number;
  unit?: string;
}

const weightFormat = new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 3 });

/** Ціна за кілограм із суми рядка: копійки суми округлені, тож підходять кілька цін — беремо круглішу. */
function unitPrice(total: number, weight: number) {
  const exact = (total * 1000) / weight;
  const round = Math.round(exact / 10) * 10;
  return Math.abs((round * weight) / 1000 - total) <= 0.5 ? round : Math.round(exact);
}

/** «0,734 кг × 76,90 ₴» для вагового товару, «3 × 24,50 ₴» для штучного; одна штука — порожньо. */
export function lineText({ quantity, price, total, weight, unit }: PricedLine, currency: string, language: string) {
  if (weight) {
    const amount = weightFormat.format(weight / 1000) + (unit ? `\u00a0${unit}` : "");
    return `${amount} × ${formatMoney(unitPrice(total, weight), currency, language)}`;
  }
  return quantity > 1 ? `${quantity} × ${formatMoney(price, currency, language)}` : "";
}
