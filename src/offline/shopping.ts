import type { ShoppingList } from "../services/apiShopping";
import { pendingEntries, type ShoppingChange } from "./outbox";

function apply(lists: ShoppingList[], change: ShoppingChange): ShoppingList[] {
  const items = (list: ShoppingList) => {
    switch (change.op) {
      case "add":
        return list.id === change.listId && !list.items.some((i) => i.id === change.item.id)
          ? [...list.items, change.item]
          : list.items;
      case "patch":
        return list.items.map((i) => (i.id === change.id ? { ...i, ...change.patch } : i));
      case "delete":
        return list.items.filter((i) => i.id !== change.id);
      case "clear":
        return list.id === change.listId ? list.items.filter((i) => !i.is_bought) : list.items;
    }
  };
  return lists.map((list) => ({ ...list, items: items(list) }));
}

/** Відповідь сервера ще не знає про ненадіслане з цього пристрою: додаємо його самі. */
export const withPendingShopping = (lists: ShoppingList[]) =>
  pendingEntries().reduce((acc, entry) => (entry.shopping ? apply(acc, entry.shopping) : acc), lists);

export { apply as applyShoppingChange };
