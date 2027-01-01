import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";

import { pendingEntries, submit, type NewEntry, type ShoppingChange } from "../../../offline/outbox";
import { recordId } from "../../../offline/recordId";
import { applyShoppingChange } from "../../../offline/shopping";
import {
  createShoppingListApi,
  deleteShoppingListApi,
  updateShoppingListApi,
  type ShoppingItem,
  type ShoppingList,
} from "../../../services/apiShopping";

const KEY = ["shopping-lists"];

// Дії над списками покупок. Зміни пунктів показуємо одразу (оптимістично) й
// відкочуємо, якщо сервер відмовив.

interface NewItem {
  /** Номер дає телефон: повтор після обриву звʼязку не додасть пункт двічі. */
  id: string;
  listId: string;
  name: string;
}

export function useShoppingActions() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: KEY });
  const fail = (message: string) => () => toast.error(message);

  // Пункти відмічають у магазині, де мережі часто немає: зміну видно одразу, а на
  // сервер вона йде через чергу, хоч би й за годину.
  const send = async (change: ShoppingChange, call: Pick<NewEntry, "method" | "url" | "json">) => {
    const id = change.op === "add" ? change.item.id : recordId();
    await submit({ id, lane: "shopping", ...call, shopping: change });
  };
  const show = (change: ShoppingChange) => {
    const previous = queryClient.getQueryData<ShoppingList[]>(KEY);
    queryClient.setQueryData<ShoppingList[]>(KEY, (lists = []) => applyShoppingChange(lists, change));
    return { previous };
  };
  const undo = (message: string) => (_e: unknown, _v: unknown, ctx?: { previous?: ShoppingList[] }) => {
    if (ctx?.previous) queryClient.setQueryData(KEY, ctx.previous);
    toast.error(message);
  };
  /** Доки зміни чекають у черзі, перепитувати сервер немає про що. */
  const settle = () => {
    if (!pendingEntries().some((entry) => entry.shopping)) void refresh();
  };

  const createList = useMutation({
    mutationFn: createShoppingListApi,
    onSuccess: refresh,
    onError: fail("Не вдалося створити список"),
  });

  const updateList = useMutation({
    mutationFn: updateShoppingListApi,
    onSuccess: refresh,
    onError: fail("Не вдалося зберегти список"),
  });

  const deleteList = useMutation({
    mutationFn: deleteShoppingListApi,
    onSuccess: refresh,
    onError: fail("Не вдалося видалити список"),
  });

  const clearBought = useMutation({
    mutationFn: (listId: string) =>
      send({ op: "clear", listId }, { method: "delete", url: `/shopping-lists/${listId}/completed` }),
    onMutate: (listId) => show({ op: "clear", listId }),
    onError: undo("Не вдалося очистити куплене"),
    onSettled: settle,
  });

  const addItem = useMutation({
    mutationFn: ({ id, listId, name }: NewItem) =>
      send(
        { op: "add", listId, item: { id, list_id: listId, name, is_bought: false } },
        { method: "post", url: `/shopping-lists/${listId}/items`, json: { name, client_id: id } },
      ),
    onMutate: ({ id, listId, name }) =>
      show({ op: "add", listId, item: { id, list_id: listId, name, is_bought: false } }),
    onError: undo("Не вдалося додати пункт"),
    onSettled: settle,
  });

  const toggleItem = useMutation({
    mutationFn: ({ id, is_bought }: { id: string; is_bought: boolean }) =>
      send({ op: "patch", id, patch: { is_bought } }, { method: "put", url: `/shopping-items/${id}`, json: { is_bought } }),
    onMutate: ({ id, is_bought }) => show({ op: "patch", id, patch: { is_bought } }),
    onError: undo("Не вдалося відмітити пункт"),
    onSettled: settle,
  });

  /** «Це воно?» про товар із чека: відповідь сервер памʼятає й наступного разу не питає. */
  const answerItem = useMutation({
    mutationFn: ({ item, same }: { item: ShoppingItem; same: boolean }) =>
      send({ op: "patch", id: item.id, patch: { is_bought: same, maybe_name: "" } }, { method: "put", url: `/shopping-items/${item.id}`, json: { same } }),
    onMutate: ({ item, same }) => show({ op: "patch", id: item.id, patch: { is_bought: same, maybe_name: "" } }),
    onError: undo("Не вдалося зберегти відповідь"),
    onSettled: settle,
  });

  const renameItem = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) =>
      send({ op: "patch", id, patch: { name } }, { method: "put", url: `/shopping-items/${id}`, json: { name } }),
    onMutate: ({ id, name }) => show({ op: "patch", id, patch: { name } }),
    onError: undo("Не вдалося перейменувати пункт"),
    onSettled: settle,
  });

  const deleteItem = useMutation({
    mutationFn: (id: string) => send({ op: "delete", id }, { method: "delete", url: `/shopping-items/${id}` }),
    onMutate: (id) => show({ op: "delete", id }),
    onError: undo("Не вдалося видалити пункт"),
    onSettled: settle,
  });

  return {
    createList,
    updateList,
    deleteList,
    clearBought,
    addItem,
    toggleItem,
    answerItem,
    renameItem,
    deleteItem,
  };
}
