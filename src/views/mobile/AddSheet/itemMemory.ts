import type { Category } from "../../../types";
import type { DraftItem, KnownItem } from "./items";

// Куди цей товар відносили раніше. Загальний розділ («Продукти») не рахується:
// його отримує кожен нерозібраний товар, і він переважував би справжній вибір.

/** Значущі слова назви: без ваги, обʼєму й відсотків. «Молоко 2,6% 0,9 л» → молоко. */
const words = (name: string) =>
  (name.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => w.length >= 3 && !/\p{N}/u.test(w));

const isGeneral = (categories: Category[], id: string) => !id || categories.some((c) => c.parent_id === id);

/** Категорія того самого товару минулого разу; для нового — та, куди йшли всі товари з таким першим словом. */
export function remembered(known: KnownItem[], categories: Category[], name: string) {
  const own = words(name);
  if (!own.length) return "";
  const key = own.join(" ");
  const alike = new Set<string>();
  for (const item of known) {
    const chosen = item.chosen.find((id) => !isGeneral(categories, id) && categories.some((c) => c.id === id));
    if (!chosen) continue;
    const other = words(item.name);
    if (other.join(" ") === key) return chosen;
    if (other[0] === own[0]) alike.add(chosen);
  }
  return alike.size === 1 ? [...alike][0] : "";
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
