// Точна арифметика для форм: числа живуть рядками, а рахуємо цілими (BigInt).
// Так «0,1 + 0,2» лишається 0,3, а сума операції збігається з банківською.

const SCALE = 18;
const UNIT = 10n ** BigInt(SCALE);

/** Введене людиною → десятковий рядок для сервера: «12 345,60» → "12345.6". Не число — "". */
export function toNum(input: string): string {
  const clean = input.replace(/[\s\u00a0\u202f]/g, "").replace(",", ".");
  if (!/^\d*\.?\d*$/.test(clean) || !/\d/.test(clean)) return "";
  return normal(clean);
}

const normal = (value: string) => {
  const [whole, part = ""] = value.split(".");
  const cents = part.replace(/0+$/, "");
  const head = whole.replace(/^0+(?=\d)/, "") || "0";
  return cents ? `${head}.${cents}` : head;
};

const parse = (value: string): bigint => {
  const minus = value.startsWith("-");
  const [whole, part = ""] = value.replace("-", "").split(".");
  const n = BigInt(whole || "0") * UNIT + BigInt((part + "0".repeat(SCALE)).slice(0, SCALE));
  return minus ? -n : n;
};

const print = (n: bigint, digits = SCALE): string => {
  const step = 10n ** BigInt(SCALE - digits);
  const abs = n < 0n ? -n : n;
  const rounded = ((abs + step / 2n) / step) * step;
  const text = normal(`${rounded / UNIT}.${(rounded % UNIT).toString().padStart(SCALE, "0")}`);
  return n < 0n && text !== "0" ? `-${text}` : text;
};

export const add = (a: string, b: string) => print(parse(a || "0") + parse(b || "0"));
export const subtract = (a: string, b: string) => print(parse(a || "0") - parse(b || "0"));
export const multiply = (a: string, b: string, digits = 2) => print((parse(a || "0") * parse(b || "0")) / UNIT, digits);
export const divide = (a: string, b: string, digits = 8) => {
  const by = parse(b || "0");
  return by === 0n ? "0" : print((parse(a || "0") * UNIT) / by, digits);
};
export const isPositive = (value: string) => value !== "" && parse(value) > 0n;
export const compare = (a: string, b: string) => {
  const diff = parse(a || "0") - parse(b || "0");
  return diff === 0n ? 0 : diff > 0n ? 1 : -1;
};

/** Число з сервера → текст поля вводу: "12345.6" → «12 345,6»; нуль — порожнє поле. */
export function toInput(value: string | undefined | null): string {
  if (!value || parse(value) === 0n) return "";
  const [whole, part] = normal(value).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+$)/g, " ");
  return part ? `${grouped},${part}` : grouped;
}
