import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";

import { getChoresApi, getMoneyRequestsApi, getPocketsApi } from "../services/apiChildMoney";
import { errorText } from "../views/mobile/Settings/family";

/** Гроші дитини видно в кишенькових, на рахунках, у платежах і нагадуваннях. */
const KEYS = ["pocket-money", "money-requests", "chores", "templates", "reminders", "accounts", "account", "transactions", "stats"];

export const usePockets = (enabled = true) => useQuery({ queryKey: ["pocket-money"], queryFn: getPocketsApi, enabled });

export const useMoneyRequests = (enabled = true) => useQuery({ queryKey: ["money-requests"], queryFn: getMoneyRequestsApi, enabled });

export const useChores = (enabled = true) => useQuery({ queryKey: ["chores"], queryFn: getChoresApi, enabled });

/** Дія з грошима дитини: оновлює все, де їх видно, і каже, що вийшло. */
export function useChildMoneyAction(done: string, onDone?: () => void) {
  const queryClient = useQueryClient();
  const refresh = () => Promise.all(KEYS.map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
  return useMutation({
    mutationFn: (act: () => Promise<unknown>) => act(),
    onSuccess: async () => {
      toast.success(done);
      onDone?.();
      await refresh();
    },
    onError: async (error) => {
      toast.error(errorText(error, "Не вдалося. Спробуйте ще раз"));
      await refresh();
    },
  });
}
