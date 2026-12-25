/** Число для поля вводу: з комою, як пишуть в українській («4,32», а не «4.32»). */
export const decimalInput = (value: number | null | undefined) =>
  value === null || value === undefined ? "" : String(value).replace(".", ",");

/** Сума з копійок для поля вводу: «620 000», «10 505,50». */
export const moneyInput = (minor: number) => {
  const [whole, cents] = (Math.abs(minor) / 100).toFixed(2).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+$)/g, " ");
  return `${minor < 0 ? "-" : ""}${grouped}${cents === "00" ? "" : `,${cents}`}`;
};

/** Введене людиною число: пробіли між тисячами, кома чи крапка. Не число — NaN. */
export const parseDecimal = (value: string) => Number(value.replace(/\s/g, "").replace(",", "."));

/** Введена сума → копійки; порожнє чи не число — 0. */
export const parseMinor = (value: string) => {
  const number = parseDecimal(value);
  return Number.isFinite(number) ? Math.round(number * 100) : 0;
};
