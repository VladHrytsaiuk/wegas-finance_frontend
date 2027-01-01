import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";

import { getBooksApi, getReadingGoalsApi } from "../services/apiBooks";
import { errorText } from "../views/mobile/Settings/family";

const KEYS = ["books", "book-offers", "reading-goals", "reminders", "money-requests"];

export const useBooks = () => useQuery({ queryKey: ["books"], queryFn: getBooksApi });
export const useReadingGoals = () => useQuery({ queryKey: ["reading-goals"], queryFn: getReadingGoalsApi });

/** Дія з книжкою: оновлює все, де її видно. done — що сказати після неї. */
export function useBookAction(done = "", onDone?: () => void) {
  const queryClient = useQueryClient();
  const refresh = () => Promise.all(KEYS.map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
  return useMutation({
    mutationFn: (act: () => Promise<unknown>) => act(),
    onSuccess: async () => {
      await refresh();
      if (done) toast.success(done);
      onDone?.();
    },
    onError: (error) => {
      toast.error(errorText(error, "Не вдалося. Спробуйте ще раз"));
      void refresh();
    },
  });
}
