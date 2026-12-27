import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";

import { undoToast } from "../mobile/undoToast";
import { answerCategoryApi, getCategoryReviewApi, type CategoryReview, type ReviewGroup } from "../services/apiCategoryReview";
import { errorText } from "../views/mobile/Settings/family";

// «Уточніть категорії»: перекази й невідомі магазини, яким сервер поставив загальну
// категорію. Ключ починається з «transactions»: нові операції оновлюють і цей список.
const KEY = ["transactions", "category-review"];

const refreshed = ["transaction", "transactions", "transactions-infinite", "stats", "budgets"];

export function useCategoryReview() {
  const queryClient = useQueryClient();
  // Старий сервер цього не вміє: тоді просто нічого не питаємо.
  const { data } = useQuery({ queryKey: KEY, queryFn: getCategoryReviewApi, retry: false, staleTime: 60_000 });
  const review = Array.isArray(data?.groups) ? data : undefined;

  const refresh = () => {
    for (const key of refreshed) void queryClient.invalidateQueries({ queryKey: [key] });
  };

  const { mutate } = useMutation({
    mutationFn: async ({ groups, categoryId, undo }: { groups: ReviewGroup[]; categoryId?: string; undo?: boolean; text?: string }) => {
      // Лишити як є або повернути — кожній групі своя категорія.
      const target = new Map<string, string[]>();
      for (const group of groups) {
        const id = categoryId ?? (undo ? group.category_id : "");
        target.set(id, [...(target.get(id) ?? []), ...group.ids]);
      }
      for (const [category_id, ids] of target) await answerCategoryApi({ ids, category_id, undo });
    },
    onMutate: async ({ groups, undo }) => {
      await queryClient.cancelQueries({ queryKey: KEY });
      if (undo) return;
      const gone = new Set(groups.flatMap((g) => g.ids));
      queryClient.setQueryData<CategoryReview>(KEY, (old) => old && { ...old, groups: old.groups.filter((g) => !g.ids.some((id) => gone.has(id))) });
    },
    onSuccess: (_, { groups, undo, text }) => {
      // Порожню категорію сервер не поверне, тож і не обіцяємо.
      if (undo || !text) return;
      if (groups.every((g) => g.category_id)) undoToast(text, () => mutate({ groups, undo: true }));
      else toast.success(text);
    },
    onError: (error) => toast.error(errorText(error, "Не вдалося зберегти категорію")),
    onSettled: refresh,
  });

  return {
    groups: review?.groups ?? [],
    suggestions: review?.suggestions ?? {},
    transferCategory: review?.transfer_category ?? "",
    /** Без categoryId — лишити ту, що є. З text покажемо сповіщення з «Повернути». */
    answer: (groups: ReviewGroup[], categoryId?: string, text?: string) => mutate({ groups, categoryId, text }),
    undo: (groups: ReviewGroup[]) => mutate({ groups, undo: true }),
  };
}
