import type { QueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";

import { getShoppingListsApi, type ShoppingList } from "../../../services/apiShopping";

/** Чек звʼязано: сервер міг викреслити покупки зі списків — кажемо, що саме. */
export async function afterReceipt(queryClient: QueryClient, transactionIds: string[]) {
  void queryClient.invalidateQueries({ queryKey: ["asset-offers"] });
  const before = queryClient.getQueryData<ShoppingList[]>(["shopping-lists"]);
  const known = new Set(before?.flatMap((l) => l.items).filter((i) => i.is_bought).map((i) => i.id));
  try {
    const lists = await queryClient.fetchQuery({ queryKey: ["shopping-lists"], queryFn: getShoppingListsApi, staleTime: 0 });
    const items = lists.flatMap((l) => l.items);
    const bought = items.filter((i) => i.bought_tx_id && transactionIds.includes(i.bought_tx_id) && !known.has(i.id));
    if (bought.length) toast.success(`Викреслено зі списку: ${bought.map((i) => i.name).join(", ")}`, { duration: 5000 });
  } catch {
    // Списки оновляться, коли їх відкриють.
  }
}
