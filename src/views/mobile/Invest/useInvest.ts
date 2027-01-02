import { useCallback } from "react";
import { useMutation, useQuery, useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import toast from "react-hot-toast";

import {
  getAnalyticsApi,
  getCalendarApi,
  getConnectionsApi,
  getImportsApi,
  getInvestAdviceApi,
  getInstrumentApi,
  getInstrumentsApi,
  getInvestGoalsApi,
  getInvestSettingsApi,
  getKindsApi,
  getOverviewApi,
  getPlanApi,
  getPortfolioApi,
  saveInvestSettingsApi,
  type InvestCurrency,
  type InvestSettings,
  type InvestSettingsInput,
} from "../../../services/apiInvest";
import { getInvestPlacesApi } from "../../../services/apiInvestPlaces";

// Дані інвестицій. Усі ключі починаються з "invest": будь-яка зміна журналу
// перераховує все (вартість, дохідність, податок), тож оновлюємо їх разом.

/** Текст помилки: сервер пояснює її словами для людини, тож показуємо їх. */
export const investError = (error: unknown, fallback: string) => {
  const text = isAxiosError<{ error?: string }>(error) ? error.response?.data?.error : undefined;
  return text && error && isAxiosError(error) && (error.response?.status ?? 500) < 500 ? text : fallback;
};
export const showError = (fallback: string) => (error: unknown) => void toast.error(investError(error, fallback));

export const useInvestSettings = () => useQuery({ queryKey: ["invest", "settings"], queryFn: getInvestSettingsApi, staleTime: 5 * 60 * 1000 });

/** У чому показувати суми. Одна валюта на всі екрани простору. */
export function useInvestCurrency() {
  const { data } = useInvestSettings();
  return data?.currency;
}

export function useRefreshInvest() {
  const client = useQueryClient();
  /** budget — операція торкнулась карток, тож оновлюємо й облік витрат. */
  return useCallback(
    (budget = false) => client.invalidateQueries(budget ? undefined : { queryKey: ["invest"] }),
    [client],
  );
}

export function useSaveInvestSettings() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: saveInvestSettingsApi,
    onMutate: (input: InvestSettingsInput) => {
      const before = client.getQueryData<InvestSettings>(["invest", "settings"]);
      // Ключ і сховані підказки в налаштуваннях не лежать: решту показуємо одразу.
      const change = { ...input, quote_key: undefined, dismiss_hint: undefined, show_hints: undefined };
      if (before) client.setQueryData(["invest", "settings"], { ...before, ...change });
      return { before };
    },
    onSuccess: (data) => {
      client.setQueryData(["invest", "settings"], data);
      return client.invalidateQueries({ queryKey: ["invest"], predicate: (q) => q.queryKey[1] !== "settings" });
    },
    onError: (error, _input, context) => {
      if (context?.before) client.setQueryData(["invest", "settings"], context.before);
      showError("Не вдалося зберегти налаштування")(error);
    },
  });
}

/**
 * Дані рахуються в обраній валюті, тож спершу чекають на параметри. Якщо параметри
 * не прийшли, запит навіть не почнеться: тоді помилка саме їхня, а не вічне завантаження.
 */
const useWithSettings = <T,>(query: UseQueryResult<T>) => {
  const settings = useInvestSettings();
  const failed = settings.isError && !settings.data;
  return {
    data: query.data,
    isPending: !failed && query.isPending,
    isError: failed || query.isError,
    error: failed ? settings.error : query.error,
  };
};

const useIn = <T,>(name: string, load: (currency: InvestCurrency) => Promise<T>, extra: readonly unknown[] = []) => {
  const currency = useInvestCurrency();
  const query = useQuery({
    queryKey: ["invest", name, currency, ...extra],
    queryFn: () => load(currency!),
    enabled: !!currency,
    placeholderData: (previous) => previous,
  });
  return useWithSettings(query);
};

/** Список місць із логотипами: міняється рідко. */
export const usePlaces = () => useQuery({ queryKey: ["invest", "places"], queryFn: getInvestPlacesApi, staleTime: 5 * 60_000 });

export const useOverview = () => useIn("overview", getOverviewApi);
export const usePortfolio = () => useIn("portfolio", getPortfolioApi);
export const useAnalytics = () => useIn("analytics", getAnalyticsApi);
export const useCalendar = () => useIn("calendar", getCalendarApi);
export const useInvestAdvice = () => useIn("advice", getInvestAdviceApi);
export const usePlan = (fresh: string) => useIn("plan", (currency) => getPlanApi(currency, fresh), [fresh]);

export function useInstrumentCard(id: string) {
  const currency = useInvestCurrency();
  // Без попередніх даних: на мить показати чужий актив гірше, ніж зачекати.
  const query = useQuery({
    queryKey: ["invest", "instrument", id, currency],
    queryFn: () => getInstrumentApi(id, currency!),
    enabled: !!currency && !!id,
  });
  return useWithSettings(query);
}

export const useKinds = () => useQuery({ queryKey: ["invest", "kinds"], queryFn: getKindsApi, staleTime: 5 * 60 * 1000 });
export const useInstruments = () => useQuery({ queryKey: ["invest", "instruments"], queryFn: getInstrumentsApi });
export const useInvestGoals = () => useQuery({ queryKey: ["invest", "goals"], queryFn: getInvestGoalsApi });
export const useImports = () => useQuery({ queryKey: ["invest", "imports"], queryFn: getImportsApi });
export const useConnections = () =>
  useQuery({
    queryKey: ["invest", "connections"],
    queryFn: getConnectionsApi,
    // Синхронізація йде у фоні: поки триває, питаємо, чи закінчилась.
    refetchInterval: (query) => (query.state.data?.some((c) => c.syncing) ? 2500 : false),
  });
