import { addDays, format, getISODay } from "date-fns";

// Підсумок тижня Гасик приносить у неділю й тримає до вівторка, поки не подивляться.

const LAST_DAY = 2;

/** Ключ картки на Огляді; порожній — сьогодні не час. */
export function weekKey(today: Date) {
  const day = getISODay(today);
  if (day !== 7 && day > LAST_DAY) return "";
  const monday = addDays(today, day === 7 ? -6 : -6 - day);
  return `week-${format(monday, "yyyy-MM-dd")}`;
}
