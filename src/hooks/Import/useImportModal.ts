import { useState, useMemo, useRef } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

// API
import { uploadBankStatementApi, type StatementMapping, type StatementTable } from "../../services/apiImport";
import { batchCreateTransactionsApi } from "../../services/apiTransactions";
import { getCategoriesApi } from "../../services/apiCategories";
import { createCounterpartyApi, getCounterpartiesApi } from "../../services/apiCounterparties";
import { createAccountApi, getAccountsApi, setRoundUpTargetApi } from "../../services/apiAccounts";
import { waitForNextPaint } from "../../utils/render";
import { plural } from "../../mobile/plural";

// Types
import type {
  ExtendedTransaction,
  ExistingTransactionDB,
} from "../../components/import/ImportTypes";
import type { Account } from "../../services/apiAccounts";
import type { Category, Counterparty } from "../../types";

interface UseImportModalProps {
  account: Account;
  onClose?: () => void;
  /** Не питати банк: бекенд визначає його за вмістом файлу (мобільний імпорт). */
  autoDetect?: boolean;
}

interface ImportErrorResponse {
  error?: string;
}

export const useImportModal = ({ account, onClose, autoDetect }: UseImportModalProps) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  // --- 1. Визначаємо тип банку МИТТЄВО (Synchronous) ---
  const detectedBankType = useMemo(() => {
    const bank = account.bank_name?.toLowerCase() || "";
    const icon = account.icon?.toLowerCase() || "";
    const name = account.name.toLowerCase();

    // Перевірка Монобанку
    if (
      bank.includes("mono") ||
      icon.includes("mono") ||
      name.includes("mono")
    ) {
      return "monobank";
    }

    // Перевірка Привату
    if (
      bank.includes("privat") ||
      icon.includes("privat") ||
      name.includes("privat")
    ) {
      return "privatbank";
    }

    // Якщо не визначили — повертаємо null (даємо вибір користувачу)
    return null;
  }, [account]);

  // State
  const [step, setStep] = useState<"upload" | "columns" | "preview">("upload");
  const [table, setTable] = useState<StatementTable | null>(null);
  const [left, setLeft] = useState({ unread: 0, otherCurrency: 0 });
  const lastFile = useRef<File>(undefined);

  // Ініціалізуємо state одразу правильним банком або дефолтним (privatbank)
  const [bankType, setBankType] = useState<"privatbank" | "monobank">(
    detectedBankType === "monobank" ? "monobank" : "privatbank",
  );

  const [isLoading, setIsLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [detectedBank, setDetectedBank] = useState<{ bank: string; corrected: boolean } | null>(null);
  const [transactions, setTransactions] = useState<ExtendedTransaction[]>([]);
  const [general, setGeneral] = useState<Record<string, string>>({});
  const [selectedIndices, setSelectedIndices] = useState<Set<number>>(
    new Set(),
  );

  // Modal States
  const [editingTx, setEditingTx] = useState<{
    index: number;
    data: ExtendedTransaction;
  } | null>(null);

  const [duplicatePreview, setDuplicatePreview] = useState<{
    newTx: ExtendedTransaction;
    existingTx: ExistingTransactionDB;
  } | null>(null);
  const [roundUpTargetId, setRoundUpTargetId] = useState(account.round_up_target_account_id || "");

  // --- Data Fetching ---
  const { data: categories = [], isFetched: categoriesReady } = useQuery({
    queryKey: ["categories"],
    queryFn: getCategoriesApi,
  });

  const { data: counterparties = [], isFetched: counterpartiesReady } = useQuery({
    queryKey: ["counterparties"],
    queryFn: getCounterpartiesApi,
  });
  const { data: accounts = [] } = useQuery({ queryKey: ["accounts"], queryFn: getAccountsApi });
  const savingsAccounts = accounts.filter((item) => item.type === "piggy_bank" && !item.is_archived && !item.closed && item.currency === account.currency && item.id !== account.id);
  // Без названого рахунку переказ іде на скарбничку (округлення залишку).
  const hasSelectedTransfers = transactions.some((tx, index) => selectedIndices.has(index) && tx.type === "transfer" && !tx.target_account_id);

  // (Видалили зайвий запит getAccountsApi — він більше не потрібен)

  // --- Computed ---

  const invalidTransactionsCount = useMemo(() => {
    return transactions.filter(
      (tx, idx) => selectedIndices.has(idx) && tx.type !== "transfer" && !tx.category_id,
    ).length;
  }, [transactions, selectedIndices]);

  const hasInvalidTransactions = invalidTransactionsCount > 0;

  // --- Actions ---

  /** mapping — колонки незнайомого файлу; "ask" — показати їх, навіть якщо формат відомий. */
  const processFile = async (file: File, mapping?: StatementMapping | "ask") => {
    lastFile.current = file;
    setIsLoading(true);
    setFailed(false);
    try {
      await waitForNextPaint();

      // Використовуємо account.id
      const data = await uploadBankStatementApi(
        account.id,
        mapping === "ask" ? "table" : autoDetect ? "auto" : bankType,
        file,
        mapping === "ask" ? undefined : mapping,
      );
      if (data.table) {
        setTable(data.table);
        setStep("columns");
        return;
      }
      setLeft({ unread: data.unread ?? 0, otherCurrency: data.other_currency ?? 0 });
      if (data.bank_type) setDetectedBank({ bank: data.bank_type, corrected: !!data.bank_corrected });

      // Загальну «Інше» сервер міг щойно створити: тоді її ще немає в нашому списку
      const missing = [...data.transactions.map((tx) => tx.predicted_category), ...Object.values(data.general_categories ?? {})]
        .some((id) => id && !categories.some((c) => c.id === id));
      const known = missing ? await queryClient.fetchQuery({ queryKey: ["categories"], queryFn: getCategoriesApi, staleTime: 0 }) : categories;

      const processed = data.transactions.map((tx): ExtendedTransaction => {
        const foundCategory = known.find(
          (c: Category) => c.id === tx.predicted_category,
        );
        const foundCounterparty = counterparties.find(
          (cp: Counterparty) =>
            tx.counterparty_id ? cp.id === tx.counterparty_id : cp.name.toLowerCase() === tx.counterparty_name?.toLowerCase(),
        );
        return {
          ...tx,
          category_id: foundCategory ? foundCategory.id : "",
          counterparty_id: foundCounterparty ? foundCounterparty.id : "",
        };
      });

      setGeneral(data.general_categories ?? {});
      setTransactions(processed);

      const initialSelected = new Set<number>();
      processed.forEach((tx, idx) => {
        if (!tx.is_duplicate && !tx.is_potential_duplicate)
          initialSelected.add(idx);
      });
      setSelectedIndices(initialSelected);

      setStep("preview");
    } catch (err: unknown) {
      setFailed(true);
      const errorMessage = axios.isAxiosError<ImportErrorResponse>(err)
        ? err.response?.data?.error
        : undefined;
      toast.error(
        errorMessage ||
          t("export_import:importModal.error_upload", "Помилка завантаження файлу"),
      );
    } finally {
      setIsLoading(false);
    }
  };

  const readColumns = (mapping: StatementMapping | "ask") => {
    if (lastFile.current) void processFile(lastFile.current, mapping);
  };

  const handleToggle = (idx: number) => {
    if (transactions[idx].is_duplicate) return;
    const newSet = new Set(selectedIndices);
    if (newSet.has(idx)) newSet.delete(idx);
    else newSet.add(idx);
    setSelectedIndices(newSet);
  };

  const handleToggleAll = () => {
    const availableIndices = transactions
      .map((tx, i) => (tx.is_duplicate ? -1 : i))
      .filter((i) => i !== -1);
    const allSelected = availableIndices.every((i) => selectedIndices.has(i));
    setSelectedIndices(allSelected ? new Set() : new Set(availableIndices));
  };

  const handleFillEmptyCategories = () => {
    // «Інше» є майже в кожному розділі: беремо загальну свого типу, інакше покупка
    // опинялась у чужому розділі чи навіть у доходах.
    const fallbackFor = (type: string) => {
      const fromServer = categories.find((c) => c.id === general[type]);
      if (fromServer) return fromServer;
      const named = categories.filter((c: Category) => c.type === type && c.name.toLowerCase() === "інше");
      return named.find((c) => !c.parent_id) ?? (named.length === 1 ? named[0] : undefined);
    };
    const empty = transactions.filter((tx) => !tx.category_id && !tx.is_duplicate && tx.type !== "transfer");
    if (empty.some((tx) => !fallbackFor(tx.type))) {
      toast.error(
        t("export_import:importModal.error_no_categories", "Загальної категорії «Інше» немає. Виберіть категорію в рядку."),
      );
      return;
    }

    const updatedTransactions = transactions.map((tx) => {
      if (tx.category_id || tx.is_duplicate || tx.type === "transfer") return tx;
      return { ...tx, category_id: fallbackFor(tx.type)!.id, category_unsure: true };
    });

    setTransactions(updatedTransactions);

    const newSelected = new Set(selectedIndices);
    updatedTransactions.forEach((tx, idx) => {
      if (tx.category_id && !tx.is_duplicate) newSelected.add(idx);
    });
    setSelectedIndices(newSelected);

    toast.success(t("export_import:importModal.success_fill", { name: "Інше" }));
  };

  const handleSaveEdit = (updated: Partial<ExtendedTransaction>) => {
    if (!editingTx) return;
    const newTxs = [...transactions];
    const { counterparty_name: name, counterparty_id: before, bank_key: key } = newTxs[editingTx.index];
    newTxs[editingTx.index] = { ...newTxs[editingTx.index], ...updated };
    // Та сама людина чи магазин в інших рядках: рішення про контрагента спільне
    if (name && "new_counterparty" in updated && !updated.counterparty_id && updated.type !== "transfer") {
      newTxs.forEach((tx, i) => {
        if (tx.counterparty_name === name && !tx.counterparty_id && tx.type !== "transfer") newTxs[i] = { ...tx, new_counterparty: updated.new_counterparty };
      });
    }
    if (key && !before && updated.counterparty_id) {
      const { counterparty_id, counterparty_name } = updated;
      newTxs.forEach((tx, i) => {
        if (tx.bank_key === key && !tx.counterparty_id && tx.type !== "transfer") newTxs[i] = { ...tx, counterparty_id, counterparty_name: counterparty_name ?? tx.counterparty_name, new_counterparty: undefined };
      });
    }
    setTransactions(newTxs);
    setEditingTx(null);
    if (!transactions[editingTx.index].is_duplicate)
      setSelectedIndices((prev) => new Set(prev).add(editingTx.index));
  };

  const selectRoundUpTarget = async (targetId: string) => {
    await setRoundUpTargetApi(account.id, targetId || null);
    setRoundUpTargetId(targetId);
    queryClient.invalidateQueries({ queryKey: ["accounts"] });
  };

  const createRoundUpSavings = async () => {
    const created = await createAccountApi({ name: "Скарбничка", type: "piggy_bank", currency: account.currency, initial_balance: 0, color: "#f59e0b" });
    await selectRoundUpTarget(created.id);
    toast.success("Скарбничку створено та вибрано для цієї картки");
  };

  // Створені переживають невдалу спробу імпорту: повтор не робить їх удруге
  const createdCounterparties = useRef(new Map<string, string>());
  const addCounterparties = async (rows: ExtendedTransaction[]) => {
    const ids = createdCounterparties.current;
    for (const { new_counterparty: draft } of rows) {
      const key = draft?.name.toLowerCase();
      if (!draft || !key || ids.has(key)) continue;
      const known = counterparties.find((c: Counterparty) => c.name.toLowerCase() === key);
      ids.set(key, known?.id ?? (await createCounterpartyApi(draft)).id);
    }
    return ids;
  };

  const { mutate: importBatch, isPending: isSaving } = useMutation({
    mutationFn: async () => {
      const chosen = transactions
        .filter((_, i) => selectedIndices.has(i))
        .map((tx) => (tx.type === "transfer" || tx.counterparty_id ? { ...tx, new_counterparty: undefined } : tx));
      const added = await addCounterparties(chosen);
      const payload = chosen
        .map((tx) => ({
          account_id: account.id, // Використовуємо account.id
          target_account_id: tx.type === "transfer" ? (tx.target_account_id || roundUpTargetId) : "",
          transfer_direction: tx.transfer_direction || "out",
          target_amount: tx.type === "transfer" && !tx.pair_transaction_id ? tx.target_amount || undefined : undefined,
          pair_transaction_id: tx.type === "transfer" ? tx.pair_transaction_id : undefined,
          amount: Math.abs(tx.amount),
          date: tx.date,
          note: tx.description || tx.counterparty_name,
          bank_name: tx.bank_name,
          counterparty_name: tx.new_counterparty?.name ?? tx.counterparty_name,
          counterparty_id: tx.counterparty_id || added.get(tx.new_counterparty?.name.toLowerCase() ?? "") || "",
          category_id: tx.category_id || "",
          // Лишили загальну: після імпорту запропонуємо уточнити.
          category_unsure: tx.type !== "transfer" && (!tx.category_id || !!tx.category_unsure),
          type: tx.type,
        }));
      return batchCreateTransactionsApi(payload);
    },
    onSuccess: (data) => {
      const learned = data?.remembered ?? 0;
      toast.success(
        t("export_import:importModal.success_import", {
          count: data?.count || selectedIndices.size,
        }) + (learned ? `. Запамʼятали ${learned}\u00a0${plural(learned, "назву", "назви", "назв")} контрагентів` : ""),
      );
      // Баланс рахунку й підсумки теж змінились — інакше вони лишались старими.
      for (const key of ["transactions", "transactions-infinite", "accounts", "account", "stats", "counterparties", "counterparty-names"]) {
        queryClient.invalidateQueries({ queryKey: [key] });
      }
      onClose?.();
    },
    onError: (err: unknown) => {
      queryClient.invalidateQueries({ queryKey: ["counterparties"] });
      const reply = axios.isAxiosError<ImportErrorResponse>(err) ? err.response?.data?.error : undefined;
      const errorMessage = reply || (err instanceof Error ? err.message : "Unknown error");
      toast.error(t("export_import:importModal.error_save") + ": " + errorMessage);
    },
  });

  return {
    state: {
      step,
      bankType,
      detectedBank,
      table,
      left,
      isSpreadsheet: /\.(csv|xlsx?)$/i.test(lastFile.current?.name ?? ""),
      isLoading,
      failed,
      ready: categoriesReady && counterpartiesReady,
      transactions,
      selectedIndices,
      editingTx,
      duplicatePreview,
      // Тепер lockedBankType це те саме, що й detectedBankType
      lockedBankType: detectedBankType,
      invalidTransactionsCount,
      hasInvalidTransactions,
      isSaving,
      savingsAccounts,
      roundUpTargetId,
      hasSelectedTransfers,
    },
    data: {
      categories,
      counterparties,
      accounts,
    },
    actions: {
      setStep,
      setBankType,
      setEditingTx,
      setDuplicatePreview,
      processFile,
      readColumns,
      handleToggle,
      handleToggleAll,
      handleFillEmptyCategories,
      handleSaveEdit,
      selectRoundUpTarget,
      createRoundUpSavings,
      importBatch,
    },
    t,
  };
};
