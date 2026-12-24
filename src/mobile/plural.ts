/** Українська множина: 1 ціль, 2 цілі, 5 цілей. */
export function plural(n: number, one: string, few: string, many: string) {
  const mod10 = Math.abs(n) % 10;
  const mod100 = Math.abs(n) % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

export const daysText = (n: number) => `${n}\u00a0${plural(n, "день", "дні", "днів")}`;
