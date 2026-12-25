import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";

import {
  doneReminderApi,
  getRemindersApi,
  hideReminderApi,
  saveReminderSettingsApi,
  undoneReminderApi,
  type ReminderItem,
  type ReminderList,
  type ReminderSettings,
} from "../../services/apiReminders";
import { skipTemplateApi, unskipTemplateApi } from "../../services/apiTemplates";
import { undoToast } from "../../mobile/undoToast";

const KEY = ["reminders"];

export function useReminders() {
  const { data, isLoading, isSuccess } = useQuery({ queryKey: KEY, queryFn: getRemindersApi });
  return { items: data?.items ?? [], settings: data?.settings ?? null, isLoading, isSuccess };
}

const finishApi = (item: ReminderItem) =>
  item.template_id ? skipTemplateApi(item.template_id) : item.id ? doneReminderApi(item.id) : hideReminderApi(item.key);
const undoApi = (item: ReminderItem) =>
  item.template_id
    ? unskipTemplateApi(item.template_id, item.date)
    : item.id
      ? undoneReminderApi(item.id, item.date)
      : hideReminderApi(item.key, true);

/** Виконати власне або сховати розраховане. */
export function useFinishReminder() {
  const queryClient = useQueryClient();
  const refresh = () => Promise.all([KEY, ["templates"]].map((queryKey) => queryClient.invalidateQueries({ queryKey })));
  const undo = async (item: ReminderItem) => {
    try {
      await undoApi(item);
    } catch {
      toast.error("Не вдалося повернути нагадування");
    }
    await refresh();
  };
  return useMutation({
    mutationFn: finishApi,
    // Рядок зникає одразу, як пункт зі списку покупок.
    onMutate: async (item) => {
      await queryClient.cancelQueries({ queryKey: KEY });
      const before = queryClient.getQueryData<ReminderList>(KEY);
      if (before) queryClient.setQueryData<ReminderList>(KEY, { ...before, items: before.items.filter((i) => i.key !== item.key) });
      return { before };
    },
    onError: (_error, _item, context) => {
      if (context?.before) queryClient.setQueryData(KEY, context.before);
      toast.error("Не вдалося зберегти");
    },
    onSuccess: (_data, item) => {
      undoToast(!item.id && !item.template_id ? "Про цей строк більше не нагадаємо" : item.repeat ? "Виконано, перенесено на наступну дату" : "Виконано", () => void undo(item));
    },
    onSettled: refresh,
  });
}

export function useSaveReminderSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: saveReminderSettingsApi,
    onMutate: async (settings: ReminderSettings) => {
      await queryClient.cancelQueries({ queryKey: KEY });
      const before = queryClient.getQueryData<ReminderList>(KEY);
      if (before) queryClient.setQueryData<ReminderList>(KEY, { ...before, settings });
      return { before };
    },
    onError: (_error, _settings, context) => {
      if (context?.before) queryClient.setQueryData(KEY, context.before);
      toast.error("Не вдалося зберегти налаштування");
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}
