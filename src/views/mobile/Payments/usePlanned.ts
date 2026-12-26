import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";

import { useSettings } from "../../../context/SettingsContext";
import { useReminders } from "../../../hooks/Reminders/useReminders";
import { useExchangeRates } from "../../../hooks/useExchangeRates";
import { TEMPLATE_KEYS, useTemplates } from "../../../hooks/useTemplates";
import { undoToast } from "../../../mobile/undoToast";
import { getAccountsApi } from "../../../services/apiAccounts";
import { hideReminderApi } from "../../../services/apiReminders";
import { createTemplateApi, getTemplateSuggestionsApi, type TemplateSuggestion } from "../../../services/apiTemplates";
import { inMonthOf, monthEnd, plannedTotals, plannedUntil, templateFromSuggestion, toDay } from "./planned";

/** Усі строки від сьогодні (і прострочене) до кінця вказаного місяця. */
export function usePlanned(month: string) {
  const { currency } = useSettings();
  const { convert } = useExchangeRates();
  const { templates, isLoading, isSuccess } = useTemplates();
  const { items: reminders } = useReminders();
  const { data: accounts = [] } = useQuery({ queryKey: ["accounts"], queryFn: getAccountsApi });
  const today = toDay(new Date());
  const list = useMemo(
    () => inMonthOf(plannedUntil(templates, reminders, accounts, currency, today, monthEnd(month)), month, today),
    [templates, reminders, accounts, currency, today, month],
  );
  return { list, totals: plannedTotals(list, convert, currency), templates, accounts, today, isLoading, isSuccess };
}

/** Скільки ще сплатити до кінця поточного місяця. */
export const useLeftToPay = () => usePlanned(toDay(new Date()).slice(0, 7)).totals.out;

// Ключ починається з «templates»: новий шаблон одразу оновлює й пропозиції.
const SUGGESTIONS = ["templates", "suggestions"];

export function useSuggestions() {
  const queryClient = useQueryClient();
  const { data: suggestions = [], isLoading } = useQuery({ queryKey: SUGGESTIONS, queryFn: getTemplateSuggestionsApi });
  const refresh = () => queryClient.invalidateQueries({ queryKey: SUGGESTIONS });
  const undo = async (key: string) => {
    try {
      await hideReminderApi(key, true);
    } catch {
      toast.error("Не вдалося повернути пропозицію");
    }
    await refresh();
  };
  const dismiss = useMutation({
    mutationFn: (s: TemplateSuggestion) => hideReminderApi(s.key),
    onSuccess: async (_data, s) => {
      undoToast(`Більше не пропонуємо: ${s.title}`, () => void undo(s.key));
      await refresh();
    },
    onError: () => toast.error("Не вдалося сховати пропозицію"),
  });
  const addAll = useMutation({
    mutationFn: async (list: TemplateSuggestion[]) => {
      // По одному: сервер пише в базу по черзі, а збій на одному не губить решти.
      let failed = 0;
      for (const s of list) await createTemplateApi(templateFromSuggestion(s)).catch(() => (failed += 1));
      return { added: list.length - failed, failed };
    },
    onSuccess: ({ added, failed }) => {
      if (added > 0) toast.success(`Додано в календар: ${added}`);
      if (failed > 0) toast.error(`Не вдалося додати: ${failed}`);
    },
    onSettled: () => Promise.all(TEMPLATE_KEYS.map((key) => queryClient.invalidateQueries({ queryKey: [key] }))),
  });
  return { suggestions, isLoading, dismiss, addAll };
}
