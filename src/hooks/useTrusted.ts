import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";

import { getTrustedApi } from "../services/apiTrusted";
import { errorText } from "../views/mobile/Settings/family";

export const useTrusted = (enabled = true) => useQuery({ queryKey: ["trusted-access"], queryFn: getTrustedApi, enabled });

/** Дія з довіреним доступом: оновлює все про нього й каже, що вийшло. */
export function useTrustedAction(onDone?: () => void) {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["trusted-access"] });
  return useMutation({
    mutationFn: ({ act }: { act: () => Promise<unknown>; done: string }) => act(),
    onSuccess: async (_, { done }) => {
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
