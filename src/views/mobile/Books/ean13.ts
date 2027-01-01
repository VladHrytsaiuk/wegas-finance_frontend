// Штрихкод EAN-13 з кадру камери чи фото. Власний, бо Safari на iPhone не вміє
// розпізнавати коди сам, а сканер має працювати в книгарні й без інтернету.

/** Ширини смужок цифри (світла, темна, світла, темна) у лівій половині, непарний набір. */
const DIGITS = [
  [3, 2, 1, 1], [2, 2, 2, 1], [2, 1, 2, 2], [1, 4, 1, 1], [1, 1, 3, 2],
  [1, 2, 3, 1], [1, 1, 1, 4], [1, 3, 1, 2], [1, 2, 1, 3], [3, 1, 1, 2],
];
/** Якими наборами записано шість лівих цифр (1 — парний): так закодовано першу цифру. */
const FIRST = ["000000", "001011", "001101", "001110", "010011", "011001", "011100", "010101", "010110", "011010"];
const RUNS = 59; // 3 + 6·4 + 5 + 6·4 + 3
const MODULES = 95;

/** Межі темного й світлого з точністю до частки точки. Перша межа — початок темного. */
function edgesOf(row: Float32Array): number[] {
  const n = row.length;
  const reach = Math.max(8, Math.round(n / 24));
  const edges: number[] = [];
  let sum = 0;
  let from = 0;
  let to = 0;
  let previous = 0;
  for (let i = 0; i < n; i++) {
    while (to < n && to <= i + reach) sum += row[to++];
    while (from < i - reach) sum -= row[from++];
    // Поріг — середнє довкола: світло на обкладинці рідко буває рівним.
    const now = row[i] - sum / (to - from);
    if (i > 0 && previous * now < 0) {
      const dark = now < 0;
      if (dark === (edges.length % 2 === 0)) edges.push(i - 1 + previous / (previous - now));
    }
    if (now !== 0) previous = now;
  }
  return edges;
}

function digitAt(widths: number[], at: number, mirrored: boolean): { digit: number; even: boolean; error: number } {
  const w = mirrored ? [widths[at + 3], widths[at + 2], widths[at + 1], widths[at]] : widths.slice(at, at + 4);
  const total = w[0] + w[1] + w[2] + w[3];
  let best = { digit: -1, even: false, error: Infinity };
  DIGITS.forEach((pattern, digit) => {
    for (const even of [false, true]) {
      let error = 0;
      // Сума сусідніх смужок від розтікання не залежить, тож важить більше.
      for (let i = 0; i < 4; i++) error += Math.abs((w[i] / total) * 7 - pattern[even ? 3 - i : i]);
      for (let i = 0; i < 3; i++) error += 2 * Math.abs(((w[i] + w[i + 1]) / total) * 7 - pattern[even ? 3 - i : i] - pattern[even ? 2 - i : i + 1]);
      if (error < best.error) best = { digit, even, error };
    }
  });
  return best;
}

export function validEan13(code: string) {
  if (!/^\d{13}$/.test(code)) return false;
  return [...code].reduce((sum, c, i) => sum + Number(c) * (i % 2 ? 3 : 1), 0) % 10 === 0;
}

/** Підсилює межі, розмиті нерізкою камерою: reach — на скільки точок розмито. */
function sharpen(row: Float32Array, reach: number) {
  const out = new Float32Array(row.length);
  const at = (i: number) => row[Math.min(row.length - 1, Math.max(0, i))];
  for (let i = 0; i < row.length; i++) out[i] = row[i] + 3 * (row[i] - (at(i - reach) + at(i) + at(i + reach)) / 3);
  return out;
}

/** Охоронні смужки: початок, середина, кінець. Усі завширшки в один модуль. */
const GUARDS = [0, 1, 2, 27, 28, 29, 30, 31, 56, 57, 58];

function readRow(row: Float32Array): string | null {
  const edges = edgesOf(row);
  for (let start = 0; start + RUNS < edges.length; start += 2) {
    const length = edges[start + RUNS] - edges[start];
    const unit = length / MODULES;
    if (unit < 0.9) continue;
    const widths = Array.from({ length: RUNS }, (_, i) => (edges[start + i + 1] - edges[start + i]) / unit);
    if (GUARDS.some((i) => widths[i] < 0.15 || widths[i] > 2)) continue;
    // Фарба розтікається, розмиття звужує світле: на скільки темне ширше, видно з охоронних смужок.
    const mean = (odd: number) => {
      const list = GUARDS.filter((i) => i % 2 === odd);
      return list.reduce((sum, i) => sum + widths[i], 0) / list.length;
    };
    const spread = (mean(0) - mean(1)) / 2;
    if (Math.abs(spread) > 0.7) continue;
    for (let i = 0; i < RUNS; i++) widths[i] += i % 2 ? spread : -spread;
    let sets = "";
    let digits = "";
    let error = 0;
    for (let i = 0; i < 12 && error < Infinity; i++) {
      const at = i < 6 ? 3 + i * 4 : 32 + (i - 6) * 4;
      const span = widths[at] + widths[at + 1] + widths[at + 2] + widths[at + 3];
      const found = digitAt(widths, at, false);
      if (span < 5.6 || span > 8.4 || found.error > 5.5) error = Infinity;
      // Праві цифри починаються з темного, ширини ті самі, що в непарному наборі.
      else if (i >= 6 && found.even) error = Infinity;
      else {
        error += found.error;
        digits += found.digit;
        if (i < 6) sets += found.even ? "1" : "0";
      }
    }
    const first = FIRST.indexOf(sets);
    if (error === Infinity || first < 0) continue;
    const code = first + digits;
    if (validEan13(code)) return code;
  }
  return null;
}

/** Скільки рядків картинки переглядаємо в кожному напрямку. */
const LINES = 25;
/** Стільки рядків мають прочитати однаково: контрольна цифра ловить не всі помилки. */
const AGREE = 2;

export function readEan13(image: { data: Uint8ClampedArray; width: number; height: number }): string | null {
  const { data, width, height } = image;
  const seen = new Map<string, number>();
  const gray = (x: number, y: number) => {
    const p = (y * width + x) * 4;
    return data[p] * 0.3 + data[p + 1] * 0.59 + data[p + 2] * 0.11;
  };
  for (const across of [false, true]) {
    const length = across ? height : width;
    const depth = across ? width : height;
    for (let line = 0; line < LINES; line++) {
      // Від середини до країв: код зазвичай посередині.
      const shift = Math.ceil(line / 2) * (line % 2 ? 1 : -1);
      const at = Math.round(depth / 2 + (shift * depth) / (LINES + 2));
      const row = new Float32Array(length);
      for (let i = 0; i < length; i++) {
        // Пʼять сусідніх точок впоперек: менше зерна, а смужки не розмиваються.
        for (let d = -2; d <= 2; d++) {
          const side = Math.min(depth - 1, Math.max(0, at + d));
          row[i] += across ? gray(side, i) : gray(i, side);
        }
      }
      for (const direction of [row, row.slice().reverse()]) {
        const code = readRow(direction) ?? readRow(sharpen(direction, 2)) ?? readRow(sharpen(direction, 4));
        if (!code) continue;
        const count = (seen.get(code) ?? 0) + 1;
        if (count >= AGREE) return code;
        seen.set(code, count);
      }
    }
  }
  return null;
}
