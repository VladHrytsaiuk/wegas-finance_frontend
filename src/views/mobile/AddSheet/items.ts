import {
  DISCOUNT_ITEM_NAME,
  isDiscountItem,
} from "../../../components/transactions/form/itemUtils";
import { decimalInput, moneyInput } from "../../../mobile/decimal";

// Товари ручного чека: чернетка в панелі «+» і перетворення для API.

export interface DraftItem {
  name: string;
  quantity: number;
  /** Ціна за одиницю, копійки. */
  price: number;
  /** Порожньо — як у самої операції. */
  categoryId: string;
  /** Сума з чека, якщо вона не дорівнює кількість × ціна (вага, округлення). */
  total?: number;
  /** Вага чи обʼєм у тисячних («734» — 0,734 кг) та одиниця; кількість тоді 1. */
  weight?: number;
  unit?: string;
  /** Товар з прив'язаного чека — зв'язок зберігається при редагуванні. */
  receiptSourceId?: string;
}

/** Сума позиції: збережена з чека або кількість × ціна. */
export const itemTotal = (item: DraftItem) =>
  item.total ?? item.quantity * item.price;

const FUEL = /бензин|дизел|диз\.|пальне|паливо|автогаз|пропан|(^|[^а-яіїєa-z])([аa]-?9[258]|дп|lpg)(?![а-яіїєa-z0-9])/i;

/** Скільки літрів пального в товарах чека; порожньо — немає або в штуках. */
export function fuelLiters(items: DraftItem[]): string {
  const thousandths = items.filter((i) => i.weight && FUEL.test(i.name) && /^л/i.test(i.unit || "л")).reduce((sum, i) => sum + i.weight!, 0);
  return thousandths ? decimalInput(thousandths / 1000) : "";
}

export interface KnownItem {
  name: string;
  price: number;
  categoryId: string;
  /** Усі категорії, куди його відносили, від останньої. */
  chosen: string[];
}

/** Копійки → текст для поля: 140, 42,5 → «42,50». */
export function minorToInput(minor: number) {
  if (!minor) return "";
  return moneyInput(minor);
}

export function itemsTotal(items: DraftItem[], discount: number) {
  return items.reduce((sum, item) => sum + itemTotal(item), 0) - discount;
}

/** Категорія, на яку припадає найбільша сума товарів, або "". */
export function dominantCategory(items: DraftItem[]) {
  const sums = new Map<string, number>();
  for (const item of items) {
    if (item.categoryId)
      sums.set(
        item.categoryId,
        (sums.get(item.categoryId) || 0) + itemTotal(item),
      );
  }
  return [...sums.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
}

/**
 * Позиції для API. Товар без категорії отримує категорію операції явно — так
 * вибір користувача потрапляє в історію, з якої бекенд підбирає категорії.
 * Знижка — окремий рядок з від'ємною ціною, як у старій формі.
 */
export function toApiItems(
  items: DraftItem[],
  discount: number,
  fallbackCategoryId: string,
  discountName = DISCOUNT_ITEM_NAME,
  discountSourceId?: string,
) {
  const rows = items.map((item) => ({
    name: item.name,
    quantity: item.quantity,
    weight: item.weight,
    unit: item.unit,
    price_per_unit: item.price,
    total_amount: itemTotal(item),
    category_id: item.categoryId || fallbackCategoryId || null,
    receipt_source_id: item.receiptSourceId,
  }));
  if (discount > 0) {
    rows.push({
      name: discountName,
      quantity: 1,
      weight: undefined,
      unit: undefined,
      price_per_unit: -discount,
      total_amount: -discount,
      category_id: null,
      receipt_source_id: discountSourceId,
    });
  }
  return rows;
}

const itemKey = (name: string) => name.trim().toLowerCase();

/** Відомі товари з минулих чеків (від нових до старих): назва, остання ціна й категорія. */
export function knownItemsFrom(
  transactions: {
    items?: {
      name: string;
      price_per_unit: number;
      weight?: number;
      category_id?: string | null;
    }[];
  }[],
) {
  const known = new Map<string, KnownItem>();
  for (const tx of transactions) {
    for (const item of tx.items || []) {
      const key = itemKey(item.name);
      if (!key || isDiscountItem(item)) continue;
      const seen = known.get(key);
      if (seen) {
        if (item.category_id) seen.chosen.push(item.category_id);
        continue;
      }
      known.set(key, {
        name: item.name.trim(),
        // Вага щоразу інша, тож минула сума вагового товару — не підказка.
        price: item.weight ? 0 : item.price_per_unit,
        categoryId: item.category_id || "",
        chosen: item.category_id ? [item.category_id] : [],
      });
    }
  }
  return [...known.values()];
}

export function findKnown(known: KnownItem[], name: string) {
  const key = itemKey(name);
  return key ? known.find((k) => itemKey(k.name) === key) : undefined;
}

/** Підказки під полем назви: спершу ті, що починаються з введеного. */
export function suggestKnown(known: KnownItem[], query: string, limit = 6) {
  const q = itemKey(query);
  if (!q) return [];
  const starts = known.filter(
    (k) => itemKey(k.name).startsWith(q) && itemKey(k.name) !== q,
  );
  const contains = known.filter(
    (k) => !itemKey(k.name).startsWith(q) && itemKey(k.name).includes(q),
  );
  return [...starts, ...contains].slice(0, limit);
}
