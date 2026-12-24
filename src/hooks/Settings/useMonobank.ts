import { useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useSync } from "../../context/SyncContext";
import { format } from "date-fns";
import {
  monobankApi,
  monoCurrency,
  type BackendMapping,
  type MonoAccount,
} from "../../services/apiMonobank";
import toast from "react-hot-toast";

export interface AccountMapping {
  isEnabled: boolean;
  name: string;
  internalId?: string; // ID існуючого рахунку в FERP
  syncFrom: string; // YYYY-MM-DD
  cardNumber?: string;
  createGoal?: boolean; // 🔥 Тільки для банок
  /** Уже збережено на сервері: рахунок обрано, змінити його не можна. */
  isSaved?: boolean;
}

export type StepType =
  | "input"
  | "loading"
  | "selection"
  | "active"
  | "rate_limit";

// --- Helpers ---
const getLast4Digits = (acc: MonoAccount) => {
  // У банки замість номера картки — її назва.
  const pan = acc.type === "jar" ? "" : (acc.maskedPan?.[0] ?? "");
  return pan.length >= 4 ? pan.slice(-4) : "";
};

const DEFAULT_SYNC_FROM = "2024-01-01";

const wantsGoal = (rawData?: string) => {
  try {
    return JSON.parse(rawData || "{}").createGoal === true;
  } catch {
    return false;
  }
};

/**
 * Налаштування рахунків: збережені або впізнані сервером (той самий номер
 * картки) і типові для решти. Одне для підключення й для повторного відкриття.
 */
function buildMapping(
  accounts: MonoAccount[],
  mappings: BackendMapping[] | null | undefined,
  enableNew: boolean,
): Record<string, AccountMapping> {
  const result: Record<string, AccountMapping> = {};
  for (const acc of accounts) {
    const isJar = acc.type === "jar";
    const last4 = getLast4Digits(acc);
    const defaultName =
      (isJar && acc.maskedPan?.[0]) || `${last4 ? `Mono *${last4}` : "Mono"} (${monoCurrency(acc.currencyCode)})`;
    const known = mappings?.find((m) => m.external_id === acc.id);
    result[acc.id] = {
      isEnabled: known ? known.is_enabled : enableNew,
      name: known?.name || defaultName,
      internalId: known?.internal_account_id ?? "",
      // День за місцевим часом: з UTC він щоразу зсувався на день назад.
      syncFrom: known && known.sync_from > 0 ? format(known.sync_from, "yyyy-MM-dd") : DEFAULT_SYNC_FROM,
      cardNumber: last4,
      createGoal: isJar && wantsGoal(known?.raw_data),
      isSaved: !!known?.id,
    };
  }
  return result;
}

type ApiErrorLike = {
  response?: {
    status?: number;
    data?: {
      error?: string;
    };
  };
};

const getApiError = (error: unknown): ApiErrorLike | null => {
  if (typeof error !== "object" || error === null) {
    return null;
  }

  return error as ApiErrorLike;
};

export function useMonobank() {
  const { t } = useTranslation();
  const { startPolling, statusData } = useSync();
  const isGlobalSyncing = statusData.is_running;

  // Стан кроків
  const [step, setStep] = useState<StepType>("loading");

  // Чи це повторне налаштування вже підключеного юзера?
  const [hasExistingConnection, setHasExistingConnection] = useState(false);

  // Дані форми
  const [token, setToken] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [accounts, setAccounts] = useState<MonoAccount[]>([]);
  const [mapping, setMapping] = useState<Record<string, AccountMapping>>({});
  const [error, setError] = useState<string | null>(null);

  // --- 1. ІНІЦІАЛІЗАЦІЯ ---
  useEffect(() => {
    const initModal = async () => {
      try {
        setStep("loading");
        setError(null);

        // Перевіряємо статус підключення
        try {
          await monobankApi.getSettings();
          setHasExistingConnection(true);
        } catch (error: unknown) {
          const apiError = getApiError(error);
          if (apiError?.response?.status === 404) {
            // Користувач ще не підключений
            setHasExistingConnection(false);
            setStep("input");
            return;
          }
          throw error; // Інша помилка — обробляємо нижче
        }

        // Отримуємо свіжі дані з Mono
        const freshData = await monobankApi.refresh();
        setAccounts(freshData.accounts);

        setMapping(buildMapping(freshData.accounts, freshData.mappings, false));
        setStep(isGlobalSyncing ? "active" : "selection");
      } catch (error: unknown) {
        const apiError = getApiError(error);
        console.error("Monobank Init Error:", error);

        if (apiError?.response?.status === 429) {
          setStep("rate_limit");
        } else if (
          apiError?.response?.status === 401 ||
          apiError?.response?.status === 403
        ) {
          // Токен протух -> кидаємо на ввід нового
          setHasExistingConnection(false);
          setStep("input");
          setError("Токен недійсний або застарів. Введіть новий.");
        } else {
          setStep("input");
          setError(
            apiError?.response?.data?.error || "Помилка завантаження даних.",
          );
        }
      }
    };

    initModal();
  }, [isGlobalSyncing]);

  // --- 2. ДІЇ (ACTIONS) ---

  const handleConnect = async () => {
    if (!token) return;
    setIsPending(true);
    setError(null);
    setStep("loading");

    try {
      const data = await monobankApi.connect(token);
      setAccounts(data.accounts);
      setHasExistingConnection(false); // Ми щойно підключились вручну

      setMapping(buildMapping(data.accounts, data.mappings, true));
      setStep("selection");
    } catch (error: unknown) {
      const apiError = getApiError(error);
      if (apiError?.response?.status === 429) {
        setError("⏳ Monobank: Зачекайте 1 хвилину (Rate Limit).");
      } else {
        setError(
          apiError?.response?.data?.error ||
            "Помилка підключення. Перевірте токен.",
        );
      }
      setStep("input");
    } finally {
      setIsPending(false);
    }
  };

  // Хендлери для UI
  const toggleAccount = (id: string, cardNumber?: string) => {
    setMapping((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        isEnabled: !prev[id].isEnabled,
        cardNumber: cardNumber || prev[id].cardNumber,
      },
    }));
  };

  const toggleCreateGoal = (id: string) => {
    setMapping((prev) => ({
      ...prev,
      [id]: { ...prev[id], createGoal: !prev[id].createGoal },
    }));
  };

  const updateAccountName = (id: string, newName: string) => {
    setMapping((prev) => ({
      ...prev,
      [id]: { ...prev[id], name: newName },
    }));
  };

  const setInternalId = (id: string, internalId: string) => {
    setMapping((prev) => ({
      ...prev,
      [id]: { ...prev[id], internalId },
    }));
  };

  const setAccountSyncDate = (id: string, date: string) => {
    setMapping((prev) => ({
      ...prev,
      [id]: { ...prev[id], syncFrom: date },
    }));
  };

  // --- 3. CONFIRM SYNC (Головний Save) ---
  const confirmSync = async () => {
    if (isGlobalSyncing) {
      setStep("active");
      return;
    }

    const selectedAccounts = Object.entries(mapping)
      // Вимкнений раніше збережений рахунок теж надсилаємо: сервер перестане його оновлювати.
      .filter(([, conf]) => conf.isEnabled || conf.isSaved)
      .map(([externalId, conf]) => {
        const originalAcc = accounts.find((a) => a.id === externalId);

        // Формуємо raw_data JSON
        const rawDataPayload = JSON.stringify({
          maskedPan: originalAcc?.maskedPan || [],
          type: originalAcc?.type || "black",
          createGoal: conf.createGoal, // 🔥 Важливий прапорець
          creditLimit: originalAcc?.creditLimit || 0,
        });

        // Конвертація дати в timestamp
        const [year, month, day] = conf.syncFrom.split("-").map(Number);
        // Важливо: місяці в JS 0-indexed
        const dateObj = new Date(year, month - 1, day);
        const syncFromTimestamp = dateObj.getTime();

        return {
          external_id: externalId,
          internal_account_id: conf.internalId || "", // Якщо пусто - створиться новий рахунок
          name: conf.name,
          is_enabled: conf.isEnabled,
          currency: monoCurrency(originalAcc?.currencyCode ?? 980),
          sync_from: syncFromTimestamp,
          raw_data: rawDataPayload,
          card_number: conf.cardNumber || "",
        };
      });

    if (!selectedAccounts.some((a) => a.is_enabled)) {
      toast.error("Оберіть хоча б один рахунок");
      return;
    }

    setIsPending(true);
    try {
      await monobankApi.confirmSync(selectedAccounts);
      startPolling();
      setStep("active");
    } catch (error: unknown) {
      const apiError = getApiError(error);
      if (apiError?.response?.status === 429) {
        setStep("rate_limit");
      } else {
        toast.error(apiError?.response?.data?.error || "Не вдалося зберегти налаштування");
      }
    } finally {
      setIsPending(false);
    }
  };

  const handleDisconnect = async () => {
    if (isGlobalSyncing) {
      toast.error("Дочекайтеся завершення синхронізації!");
      return;
    }
    try {
      await monobankApi.disconnect();
      setToken("");
      setAccounts([]);
      setMapping({});
      setHasExistingConnection(false);
      setStep("input");
    } catch {
      toast.error("Не вдалося відключити інтеграцію");
    }
  };

  return {
    state: {
      step,
      token,
      isPending,
      accounts,
      mapping,
      error,
      isGlobalSyncing,
      hasExistingConnection,
    },
    actions: {
      setToken,
      setStep,
      handleConnect,
      toggleAccount,
      toggleCreateGoal,
      updateAccountName,
      setInternalId,
      setAccountSyncDate,
      confirmSync,
      handleDisconnect,
    },
    t,
  };
}
