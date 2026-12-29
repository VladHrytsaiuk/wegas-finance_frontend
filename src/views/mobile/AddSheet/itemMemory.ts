import type { Category } from "../../../types";
import type { DraftItem, KnownItem } from "./items";

// Куди цей товар відносили раніше. Загальний розділ («Продукти») не рахується:
// його отримує кожен нерозібраний товар, і він переважував би справжній вибір.

// Ті самі правила, що й на сервері: backend/predict/item_category.go.

/** Перше слово, скорочене касою «Сільпо»: «Мол900ВигСвіже2,5%» — те саме молоко, що й деінде. */
const SHORT: Record<string, string> = {
  йог: "йогурт", ковб: "ковбаса", мол: "молоко", мор: "морозиво", нап: "напій",
  пак: "пакет", пап: "папір", печ: "печиво", серв: "серветки", цук: "цукерки", шок: "шоколад",
};

/** Значущі слова назви, також злитої: «Сік1.0VygadЯблучП/о» → сік, vygad, яблуч. Без ваги, обʼєму й відсотків. */
function words(name: string) {
  const all = name
    // Одиниці після числа («300г», «2шар») — не слова.
    .replace(/(\d)\p{Ll}{1,3}(?!\p{L})/gu, "$1 ")
    .replace(/(\p{Ll})(?=\p{Lu})/gu, "$1 ")
    .toLowerCase()
    .match(/\p{L}+/gu) ?? [];
  const found = all.map((w, i) => (i === 0 && SHORT[w]) || w).filter((w) => w.length >= 3);
  // «П0.5Світле…» — пиво.
  return /^\s*п\s?\d/iu.test(name) ? ["пиво", ...found] : found;
}

const begins = (a: string, b: string, least: number) =>
  Math.min(a.length, b.length) >= least && (a.startsWith(b) || b.startsWith(a));

/** «Банан» і «банани» — одне слово. */
const same = (a: string, b: string) => a === b || (Math.abs(a.length - b.length) <= 2 && begins(a, b, 4));

/** Наскільки схожі товари; 0 — це різні речі. */
function likeness(own: string[], other: string[]) {
  const first = own[0] === other[0] ? 10 : same(own[0], other[0]) ? 5 : 0;
  const shared = own.filter((w) => other.some((o) => same(w, o) || (first > 0 && begins(w, o, 3)))).length;
  const score = first + shared * 3;
  return score >= 5 ? score : 0;
}

const isGeneral = (categories: Category[], id: string) => !id || categories.some((c) => c.parent_id === id);

/** Категорія того самого товару минулого разу; для нового — та, куди пішла більшість найбільш схожих. */
export function remembered(known: KnownItem[], categories: Category[], name: string) {
  const own = words(name);
  if (!own.length) return "";
  const key = own.join(" ");
  let top = 1;
  let votes: string[] = [];
  for (const item of known) {
    const chosen = item.chosen.find((id) => !isGeneral(categories, id) && categories.some((c) => c.id === id));
    if (!chosen) continue;
    const other = words(item.name);
    if (!other.length) continue;
    if (other.join(" ") === key) return chosen;
    const score = likeness(own, other);
    if (score < top) continue;
    if (score > top) votes = [];
    top = score;
    votes.push(chosen);
  }
  return votes.find((id) => votes.filter((v) => v === id).length * 2 > votes.length) ?? "";
}

/** Товари, які ще лежать у загальному розділі, розкладені за памʼяттю. */
export function sortItems(items: DraftItem[], known: KnownItem[], categories: Category[]) {
  let count = 0;
  const next = items.map((item) => {
    const categoryId = isGeneral(categories, item.categoryId) ? remembered(known, categories, item.name) : "";
    if (!categoryId) return item;
    count++;
    return { ...item, categoryId };
  });
  return { items: next, count };
}
