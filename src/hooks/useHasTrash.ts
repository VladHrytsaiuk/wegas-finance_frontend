import { useQuery } from "@tanstack/react-query";

import { getAccountsApi } from "../services/apiAccounts";

/** Чи є на сервері кошик. Старий сервер стирає назавжди, тож обіцяти повернення не можна. */
export function useHasTrash() {
  const { data = [] } = useQuery({ queryKey: ["accounts"], queryFn: getAccountsApi });
  return data.some((a) => a.visibility !== undefined);
}
