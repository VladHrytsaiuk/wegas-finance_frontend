import { useSyncExternalStore } from "react";
import type { QueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";

import { errorText } from "../views/mobile/Settings/family";
import { assignCounterpartyApi, forgetNameApi, rememberNamesApi, unassignCounterpartyApi, type NamesAnswer } from "../services/apiCounterpartyNames";
import { plural } from "./plural";
import { undoToast } from "./undoToast";

// Після вибору контрагента: «Запамʼятали» зі «Скасувати» і запитання, чи поставити його в
// старих операціях із такою назвою. Форма на той час уже закрита, тому запитання живе окремо
// (BankNamesPrompt) і чекає тут.

export interface NamesQuestion {
  counterpartyId: string;
  title: string;
  waiting: number;
  names: string[];
}

/** Зміни списку «Як пише банк» у формі контрагента до збереження. */
export interface NamesDraft {
  added: string[];
  removed: string[];
}

export const NO_NAMES: NamesDraft = { added: [], removed: [] };

let question: NamesQuestion | null = null;
const listeners = new Set<() => void>();

export function askAboutNames(next: NamesQuestion | null) {
  question = next;
  listeners.forEach((run) => run());
}

export const useNamesQuestion = () =>
  useSyncExternalStore(
    (run) => {
      listeners.add(run);
      return () => listeners.delete(run);
    },
    () => question,
  );

export function refreshNames(queryClient: QueryClient) {
  for (const key of ["counterparty-names", "counterparty-guess", "transaction", "transactions", "transactions-infinite", "stats"])
    void queryClient.invalidateQueries({ queryKey: [key] });
}

export const operationsText = (n: number) => `${n}\u00a0${plural(n, "операція", "операції", "операцій")}`;

const failed = (error: unknown) => toast.error(errorText(error, "Не вдалося зберегти назву"));

/** title — назва контрагента; quiet — назву дописали вручну, казати «Запамʼятали» зайве. */
export function offerNames(queryClient: QueryClient, answer: NamesAnswer | undefined, title: string, quiet = false) {
  if (!answer) return;
  refreshNames(queryClient);
  const added = answer.remembered?.[0];
  if (added && !quiet) {
    undoToast(
      `Запамʼятали: «${added.name}» — це «${title}»`,
      async () => {
        try {
          if (answer.previous_id) await rememberNamesApi(answer.previous_id, [added.name], true);
          else await forgetNameApi(added.id);
          askAboutNames(null);
          refreshNames(queryClient);
        } catch (error) {
          failed(error);
        }
      },
      "Скасувати",
    );
  }
  if (answer.waiting > 0) askAboutNames({ counterpartyId: answer.counterparty_id, title, waiting: answer.waiting, names: answer.names });
}

export async function applyNames(queryClient: QueryClient, { counterpartyId, names }: NamesQuestion) {
  try {
    const ids = await assignCounterpartyApi(counterpartyId, { names });
    refreshNames(queryClient);
    undoToast(`Готово: ${operationsText(ids.length)}`, () =>
      void unassignCounterpartyApi(counterpartyId, ids).then(() => refreshNames(queryClient), failed),
    );
  } catch (error) {
    failed(error);
  }
}

/** «Це Мама?» — «так»: ставимо в цій операції, запамʼятовуємо назву й питаємо про решту. */
export async function confirmGuess(queryClient: QueryClient, transaction: { id: string; bank_name?: string }, counterparty: { id: string; name: string }) {
  try {
    await assignCounterpartyApi(counterparty.id, { ids: [transaction.id] });
    offerNames(queryClient, await rememberNamesApi(counterparty.id, [transaction.bank_name ?? ""]), counterparty.name);
  } catch (error) {
    refreshNames(queryClient);
    failed(error);
  }
}
