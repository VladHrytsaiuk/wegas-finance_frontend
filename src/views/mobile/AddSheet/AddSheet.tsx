import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format, subDays } from "date-fns";
import toast from "react-hot-toast";
import axios from "axios";
import styled from "styled-components";

import { useIsMobile } from "../../../hooks/useIsMobile";
import { useNavigate } from "react-router-dom";
import { HiOutlineBookmark, HiOutlineCamera, HiOutlineDocumentArrowUp, HiXMark } from "react-icons/hi2";

import { useSettings } from "../../../context/SettingsContext";
import { getAccountsApi } from "../../../services/apiAccounts";
import { getCategoriesApi } from "../../../services/apiCategories";
import {
  createCounterpartyApi,
  getCounterpartiesApi,
} from "../../../services/apiCounterparties";
import { guessCounterpartyApi, type NamesAnswer } from "../../../services/apiCounterpartyNames";
import { offerNames } from "../../../mobile/bankNames";
import {
  createTransactionApi,
  getTransactionsApi,
  updateTransactionApi,
  type CreateTxData,
} from "../../../services/apiTransactions";
import { getAssets } from "../../../services/apiAssets";
import { getUsersApi } from "../../../services/apiUsers";
import { getTagsApi } from "../../../services/apiTags";
import { isConnectionError, NO_CONNECTION } from "../../../services/connection";
import { discard, submit, type NewEntry } from "../../../offline/outbox";
import { recordId } from "../../../offline/recordId";
import { OPERATION_KEYS } from "../../../offline/useOutboxSync";
import { useUserRole } from "../../../hooks/useUserRole";
import { compressImage } from "../../../utils/compressor";
import { CURRENCY_SYMBOLS } from "../../../utils/currency";
import { formatMoney } from "../../../utils/helpers";
import type { Category, Transaction } from "../../../types";
import {
  Sheet,
  PrimaryButton,
  SheetTextButton,
} from "../../../mobile/ui/Sheet";
import { AccountValue, CategoryValue, CounterpartyValue } from "../../../mobile/ui/PickedValue";
import { Switch } from "../../../mobile/ui/Field";
import { Group, Row, Meta } from "../../../mobile/ui/Group";
import { Segmented } from "../../../mobile/ui/Segmented";
import { categoryLabel } from "../../../mobile/categoryLabel";
import { CategoryPicker, AccountPicker } from "./Pickers";
import { CounterpartyPicker, type NewCounterparty } from "./CounterpartyPicker";
import { AccountSheet } from "../Accounts/AccountSheet";
import { ItemsSheet } from "./ItemsSheet";
import { TagPicker } from "./TagPicker";
import { useTemplates } from "../../../hooks/useTemplates";
import { usedTemplateApi, type OperationTemplate } from "../../../services/apiTemplates";
import { initialFromTemplate } from "../Templates/templates";
import { AssetPicker, type NewAssetDraft } from "./AssetPicker";
import { TemplatePicker } from "./TemplatePicker";
import { PhotosSheet } from "./PhotosSheet";
import {
  emptyInitial,
  initialFromTransaction,
  type DebtType,
  type Kind,
  type SheetInitial,
} from "./editState";
import { SurpriseSheet } from "../Transaction/SurpriseSheet";
import { firstDay, surpriseDay, surprisePeople, type Surprise } from "../Transaction/surprise";
import { fingerprint, isWorthKeeping, readDraft, readEdit, writeDraft, writeEdit, type OperationDraft } from "./draft";
import type { TransactionFull } from "../Transaction/transactionFull";
import {
  dominantCategory,
  fuelLiters,
  itemsTotal,
  knownItemsFrom,
  minorToInput,
  toApiItems,
  type DraftItem,
} from "./items";
import { Chip, ChipRow } from "../../../mobile/ui/Chips";
import { parseDecimal } from "../../../mobile/decimal";
import { groupDigits, numberField } from "../../../mobile/numberField";

type Picker =
  | null
  | "category"
  | "account"
  | "target"
  | "person"
  | "merchant"
  | "items"
  | "tags"
  | "asset"
  | "template"
  | "photos"
  | "surprise";

const LAST_ACCOUNT_KEY = "m-last-account";

const DEBT_TYPES: { value: DebtType; label: string }[] = [
  { value: "loan_give", label: "Я позичив" },
  { value: "loan_repay", label: "Мені повернули" },
  { value: "debt_take", label: "Я взяв у борг" },
  { value: "debt_repay", label: "Я повернув" },
];

const UNFINISHED: Record<Kind, string> = {
  expense: "Незавершена витрата",
  income: "Незавершений дохід",
  transfer: "Незавершений переказ",
  debt: "Незавершений борг",
};

// Лишилося з минулого разу: продовжити одним дотиком або прибрати.
const Unfinished = styled.div`
  display: flex;
  align-items: stretch;
  border-radius: var(--m-radius-group);
  background: var(--m-surface);
  overflow: hidden;

  button {
    display: flex;
    align-items: center;
    justify-content: center;
    min-width: 48px;
    min-height: 56px;
    padding: 0;
    border: none;
    background: none;
    font: inherit;
    color: var(--m-label-2);
    cursor: pointer;
  }

  p {
    flex: 1;
    align-self: center;
    margin: 0;
    padding: 8px 0 8px 16px;
  }

  p + button {
    padding: 0 16px;
    font-size: 15px;
    font-weight: 600;
    color: var(--m-accent);
  }

  button:first-child {
    flex: 1;
    min-width: 0;
    justify-content: space-between;
    gap: 12px;
    padding: 8px 0 8px 16px;
    text-align: left;
  }

  span {
    display: grid;
    gap: 2px;
    min-width: 0;
  }

  b {
    font-size: 15px;
    font-weight: 600;
    color: var(--m-label);
  }

  small {
    font-size: 14px;
    overflow-wrap: anywhere;
  }

  em {
    flex-shrink: 0;
    font-size: 15px;
    font-style: normal;
    font-weight: 600;
    color: var(--m-accent);
  }
`;

const QuickActions = styled.div<{ $count: number }>`
  display: grid;
  grid-template-columns: ${(p) => (p.$count === 3 ? "auto 1fr 1fr" : "auto minmax(0, 1fr)")};
  gap: 8px;

  /* Три кнопки на найвужчих телефонах: слова важливіші за піктограми. */
  @media (max-width: 359px) {
    svg {
      display: ${(p) => (p.$count === 3 ? "none" : "block")};
    }
  }
`;

const QuickAction = styled.button.attrs({ tabIndex: 0 })`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  height: 44px;
  padding: 0 10px;
  border: none;
  border-radius: 12px;
  background: var(--m-surface);
  color: var(--m-accent);
  font: inherit;
  font-size: 15px;
  white-space: nowrap;
  font-weight: 600;
  cursor: pointer;

  &:disabled {
    opacity: 0.5;
  }
`;

const AmountField = styled.label`
  display: flex;
  align-items: baseline;
  justify-content: center;
  gap: 8px;
  cursor: text;
`;

const AmountInput = styled.input<{
  $size: number;
  $chars: number;
}>`
  /* Ширина — рівно під цифри, щоб сума з валютою стояла по центру. */
  width: calc(${(p) => p.$chars} * 1ch);
  min-width: 1ch;
  max-width: calc(100% - 48px);
  /* Над клавіатурою разом із сумою видно й наступний рядок: категорії або «Продовжити». */
  scroll-margin-bottom: 76px;
  padding: 0;
  border: none;
  background: none;
  outline: none;
  text-align: right;
  font: inherit;
  font-size: ${(p) => p.$size}px;
  line-height: 1.15;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--m-label);

  &::placeholder {
    color: var(--m-placeholder);
  }
`;

const CurrencyMark = styled.span`
  font-size: 30px;
  font-weight: 600;
  color: var(--m-label-2);
`;

// Чипи одним рядком з горизонтальною прокруткою — не з'їдають висоту.
const FieldInput = styled.input`
  flex: 1;
  width: 100%;
  min-width: 0;
  border: none;
  background: none;
  outline: none;
  font: inherit;
  font-size: 16px;
  color: var(--m-label);
  text-align: right;

  &::placeholder {
    color: var(--m-placeholder);
  }
`;

const DateInput = styled(FieldInput)`
  color: var(--m-label-2);
`;

const DateTime = styled.span`
  display: flex;
  gap: 8px;
  justify-content: flex-end;

  input[type="time"] {
    flex: 0 0 auto;
    width: auto;
  }
`;

// Підсумок «Більше» обрізається, щоб не витісняти заголовок рядка.
const SummaryMeta = styled(Meta)`
  max-width: 220px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const ReceiptPhoto = styled.button<{ $open: boolean }>`
  flex-shrink: 0;
  max-height: ${(p) => (p.$open ? "none" : "150px")};
  padding: 0;
  border: none;
  border-radius: var(--m-radius-group);
  overflow: hidden;
  background: var(--m-surface);
  cursor: ${(p) => (p.$open ? "zoom-out" : "zoom-in")};

  img {
    display: block;
    width: 100%;
  }
`;

const MismatchHint = styled.p`
  margin: -12px 0 0;
  text-align: center;
  font-size: 15px;
  color: var(--m-label-2);

  button {
    padding: 0;
    border: none;
    background: none;
    font: inherit;
    color: var(--m-accent);
    cursor: pointer;
  }
`;

const Hint = styled.p`
  margin: -8px 0 0;
  font-size: 14px;
  color: var(--m-label-2);
`;

// Сума з будь-яким роздільником → копійки.
function toMinor(value: string) {
  const number = Number.parseFloat(value.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(number) && number > 0 ? Math.round(number * 100) : 0;
}

function errorMessage(error: unknown) {
  if (axios.isAxiosError(error))
    return error.response?.data?.error || (isConnectionError(error) ? NO_CONNECTION : error.message);
  return error instanceof Error && error.message ? error.message : "Не вдалося зберегти";
}


interface AddSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpload: () => void;
  /** Наявна операція — панель працює як редагування. */
  transaction?: TransactionFull;
  /** Нова операція з готовими даними (напр. з чека). */
  prefill?: SheetInitial;
  /** Після створення — напр. прив'язати чек до нової операції. */
  onCreated?: (transactionId: string) => Promise<void> | void;
  title?: string;
  /** Одразу відкрити список товарів. */
  startWithItems?: boolean;
  /** Товар наявної операції, з якого почати: правлять його й одразу зберігають. */
  startItem?: number;
  /** Валюта боргу чи рахунку за послугу: підставляється рахунок саме в ній. */
  preferCurrency?: string;
  /** Фото чека, з якого створюють операцію: щоб бачити суму, поки її вводять. */
  receiptPhoto?: string;
  /** Нова операція з «+»: незавершене зберігається й пропонується наступного разу. */
  keepDraft?: boolean;
  /** Чиї незбережені зміни берегти, коли це ще не операція (напр. чек). */
  editKey?: string;
  /** Ненадіслана операція з черги: форма відкривається з нею й замінює її. */
  resume?: { id: string; draft: OperationDraft };
}

const SAVE_KEY = ["save-transaction"];
const QUEUED = "Збережено на пристрої. Надішлемо, щойно буде звʼязок.";

export function AddSheet({
  open,
  onOpenChange,
  onUpload,
  transaction,
  prefill,
  onCreated,
  title,
  startWithItems = false,
  startItem,
  preferCurrency,
  receiptPhoto,
  keepDraft = false,
  editKey: givenKey,
  resume,
}: AddSheetProps) {
  const isEdit = !!transaction;
  const isMobile = useIsMobile();
  const [original] = useState(() =>
    transaction
      ? initialFromTransaction(transaction)
      : (resume?.draft ?? prefill ?? emptyInitial()),
  );
  // Згорнули з незбереженими змінами: наступного разу форма відкривається з ними.
  const editKey = transaction?.id ?? givenKey;
  // У ще не створеної операції час «зараз» і підставлений рахунок щоразу інші.
  const [base] = useState(() => fingerprint(transaction ? original : { ...original, date: "", time: "", accountId: "" }));
  const [kept] = useState(() => (editKey ? readEdit(editKey, base, original) : undefined));
  const [restored, setRestored] = useState(!!kept);
  const init = kept ?? original;
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [addingAccount, setAddingAccount] = useState(false);
  const [photoExpanded, setPhotoExpanded] = useState(false);
  const { language } = useSettings();
  const photoInput = useRef<HTMLInputElement>(null);
  const morePhotosInput = useRef<HTMLInputElement>(null);
  const { user: me } = useUserRole();
  const { data: family = [] } = useQuery({ queryKey: ["users"], queryFn: getUsersApi, enabled: !isEdit });

  const [kind, setKind] = useState<Kind>(init.kind);
  const [debtType, setDebtType] = useState<DebtType>(init.debtType);
  const [amount, setAmount] = useState(init.amount);
  const [targetAmount, setTargetAmount] = useState((resume?.draft ?? kept)?.targetAmount ?? "");
  const [pickedCategoryId, setCategoryId] = useState(init.categoryId);
  const [pickedAccountId, setAccountId] = useState(init.accountId);
  const [targetAccountId, setTargetAccountId] = useState(init.targetAccountId);
  const [counterpartyId, setCounterpartyId] = useState(init.counterpartyId);
  // Де купили / від кого дохід — окремо від «Хто» в боргу.
  const [merchantId, setMerchantId] = useState(init.merchantId);
  const [date, setDate] = useState(init.date);
  const [time, setTime] = useState(init.time);
  const [tagIds, setTagIds] = useState<string[]>(init.tagIds);
  const [assetId, setAssetId] = useState(init.assetId);
  const [newAsset, setNewAsset] = useState<NewAssetDraft | null>((resume?.draft ?? kept)?.newAsset ?? null);
  const [mileage, setMileage] = useState(init.mileage);
  const [isService, setIsService] = useState(init.isService);
  const [liters, setLiters] = useState(init.liters);
  const [fullTank, setFullTank] = useState(init.fullTank);
  // Фото, прикріплені до операції (вже стиснені).
  const [photos, setPhotos] = useState<File[]>(resume?.draft.photos ?? []);
  const [note, setNote] = useState(init.note);
  const [templateId, setTemplateId] = useState(init.templateId);
  const [surprise, setSurprise] = useState<Surprise | null>(init.surprise ?? null);
  const [picker, setPicker] = useState<Picker>(null);
  // Кадром пізніше за саму форму: відкриті разом, вони ховають одна одну від VoiceOver.
  const itemsFirst = startWithItems || startItem !== undefined;
  useEffect(() => {
    if (!itemsFirst) return;
    const frame = requestAnimationFrame(() => setPicker("items"));
    return () => cancelAnimationFrame(frame);
  }, [itemsFirst]);
  // «Більше»: дата й час, теги, актив, фото — як «Додатково» у старій мобільній формі.
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [items, setItems] = useState<DraftItem[]>(init.items);
  const [discount, setDiscount] = useState(init.discount);
  // Новий ключ скидає внутрішній стан редактора товарів після збереження.
  const [formKey, setFormKey] = useState(0);
  const amountInput = useRef<HTMLInputElement>(null);

  // Незавершене. offer — те, що лишилося з минулого разу; draft — форма зараз.
  // У сховищі завжди новіше з них.
  const [offer, setOffer] = useState(() => (keepDraft ? readDraft() : undefined));
  const draft = useMemo<OperationDraft>(
    () => ({
      kind, debtType, amount, targetAmount, categoryId: pickedCategoryId, accountId: pickedAccountId,
      targetAccountId, counterpartyId, merchantId, date, time, note, items, discount, tagIds, assetId,
      newAsset, mileage, isService, liters, fullTank, templateId, photos, surprise,
      photoCount: photos.length + (newAsset?.files.length ?? 0),
    }),
    [kind, debtType, amount, targetAmount, pickedCategoryId, pickedAccountId, targetAccountId, counterpartyId,
      merchantId, date, time, note, items, discount, tagIds, assetId, newAsset, mileage, isService, liters, fullTank, templateId, photos, surprise],
  );
  const unfinished = isWorthKeeping(draft) ? draft : undefined;
  const latest = unfinished ?? offer;
  useEffect(() => {
    if (keepDraft && open) writeDraft(latest);
  }, [keepDraft, open, latest]);
  const changed = !!editKey && fingerprint(draft) !== fingerprint(original);
  useEffect(() => {
    if (editKey && open) writeEdit(editKey, base, changed ? draft : undefined);
  }, [editKey, open, base, changed, draft]);

  // Форма «+» живе весь час, поки відкрито застосунок, тож «зараз» у ній — момент запуску.
  // Порожня форма бере поточний час щоразу, як її відкрили чи повернулись у застосунок;
  // вибрані вручну дату й час не чіпаємо.
  const stamp = useRef({ date: original.date, time: original.time });
  const refreshNow = useEffectEvent(() => {
    const untouched = date === stamp.current.date && time === stamp.current.time;
    if (!keepDraft || unfinished || !untouched) return;
    const now = emptyInitial();
    stamp.current = { date: now.date, time: now.time };
    setDate(now.date);
    setTime(now.time);
  });
  useEffect(() => {
    if (!open) return;
    refreshNow();
    const back = () => document.visibilityState === "visible" && refreshNow();
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [open]);

  // Поки операція зберігається, довідники форми не оновлюємо: інакше після
  // збереження вони вантажились би ще раз для вже закритої форми.
  const saving = useIsMutating({ mutationKey: SAVE_KEY }) > 0;
  const loading = open && !saving;
  const { data: allAccounts = [], isSuccess: accountsLoaded } = useQuery({
    queryKey: ["accounts"],
    queryFn: getAccountsApi,
    enabled: loading,
  });
  const { data: allCategories = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: getCategoriesApi,
    enabled: loading,
  });
  const { data: users = [] } = useQuery({
    queryKey: ["users"],
    queryFn: getUsersApi,
    enabled: loading,
  });
  const { templates: allTemplates } = useTemplates(loading && !isEdit && !prefill && !resume);
  // Операції картки, яку читає банк, вручну не додають.
  const templates = allTemplates.filter((t) => !allAccounts.find((a) => a.id === t.account_id)?.is_synced);
  const { data: tags = [] } = useQuery({
    queryKey: ["tags"],
    queryFn: getTagsApi,
    enabled: loading,
  });
  const { data: assets = [] } = useQuery({
    queryKey: ["assets"],
    queryFn: getAssets,
    enabled: loading && (kind === "expense" || kind === "income"),
  });
  const { data: counterparties = [] } = useQuery({
    queryKey: ["counterparties"],
    queryFn: getCounterpartiesApi,
    enabled: loading && kind !== "transfer",
  });
  const { data: guess } = useQuery({
    queryKey: ["counterparty-guess", transaction?.id],
    queryFn: () => guessCounterpartyApi(transaction!.id),
    enabled: loading && isEdit && !!transaction?.bank_name && !transaction.counterparty_id,
    retry: false,
  });

  // Як у старій формі: синхронізовані рахунки теж можна обрати (витрата з фото
  // на такому рахунку йде в «Чеки» чекати банківську операцію), але
  // за замовчуванням підставляється звичайний рахунок.
  const accounts = useMemo(
    () =>
      allAccounts.filter(
        (a) =>
          !a.is_group &&
          // Стару операцію архівного рахунку теж можна змінити.
          (!a.is_archived || a.id === transaction?.account_id || a.id === transaction?.related_transaction?.account_id),
      ),
    [allAccounts, transaction],
  );
  const manualAccounts = useMemo(
    () => accounts.filter((a) => !a.is_synced && !a.closed),
    [accounts],
  );
  // Із чужого закритого рахунку не платять, але переказати на нього можна.
  const openAccounts = useMemo(() => accounts.filter((a) => !a.closed), [accounts]);
  const categories = useMemo(
    () =>
      (allCategories as Category[]).filter(
        (c) => c.type === (kind === "income" ? "income" : "expense"),
      ),
    [allCategories, kind],
  );
  const activeCounterparties = useMemo(
    () => counterparties.filter((c) => !c.is_group && !c.is_archived),
    [counterparties],
  );

  // Найчастіші категорії з останніх операцій — вибір в один дотик.
  const chipsType = kind === "income" ? "income" : "expense";
  const { data: recentOfType = [] } = useQuery({
    queryKey: ["transactions", "chips", chipsType],
    queryFn: async () => {
      const res = await getTransactionsApi({ type: chipsType, limit: 200, include: "items" });
      // Фільтр «expense» бекенду включає перекази й борги — лишаємо лише сам тип.
      return (
        (Array.isArray(res) ? res : res.data || []) as Transaction[]
      ).filter((tx) => tx.type === chipsType);
    },
    enabled: loading && (kind === "expense" || kind === "income"),
    staleTime: 5 * 60 * 1000,
  });
  const { frequent, usual } = useMemo(() => {
    const counts = new Map<string, number>();
    for (const tx of recentOfType) {
      if (tx.category_id)
        counts.set(tx.category_id, (counts.get(tx.category_id) || 0) + 1);
    }
    const list = [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([id]) => categories.find((c) => c.id === id))
      .filter((c): c is Category => !!c);
    // «Звична» — лише коли це справді звичка, а не одна-дві випадкові операції.
    const top = list[0];
    return {
      frequent: list,
      usual: top && (counts.get(top.id) || 0) >= 3 ? top.id : "",
    };
  }, [recentOfType, categories]);
  // Поки власної історії мало — загальні категорії, а не випадкові підкатегорії.
  const chips = useMemo(
    () =>
      [
        ...frequent,
        ...categories.filter((c) => !c.parent_id && !frequent.includes(c)),
      ].slice(0, 8),
    [frequent, categories],
  );

  // «Часті» у виборі контрагента: для витрати/доходу — з останніх операцій,
  // для боргу — люди з відкритим боргом.
  const merchantUsage = useMemo(() => {
    const counts = new Map<string, number>();
    for (const tx of recentOfType) {
      if (tx.counterparty_id)
        counts.set(
          tx.counterparty_id,
          (counts.get(tx.counterparty_id) || 0) + 1,
        );
    }
    return counts;
  }, [recentOfType]);
  const debtUsage = useMemo(
    () =>
      new Map(
        counterparties
          .filter((c) => c.balances?.some((b) => b.balance !== 0))
          .map((c) => [c.id, 1]),
      ),
    [counterparties],
  );
  // Остання категорія для кожного магазину — підставляється, коли його обрали.
  const merchantCategory = useMemo(() => {
    const last = new Map<string, string>();
    for (const tx of recentOfType) {
      if (
        tx.counterparty_id &&
        tx.category_id &&
        !last.has(tx.counterparty_id)
      ) {
        last.set(tx.counterparty_id, tx.category_id);
      }
    }
    return last;
  }, [recentOfType]);

  const knownItems = useMemo(
    () => (kind === "expense" ? knownItemsFrom(recentOfType) : []),
    [kind, recentOfType],
  );

  // Поки нічого не обрано: останній використаний рахунок і найчастіша категорія.
  const lastAccountId = useMemo(() => {
    try {
      return localStorage.getItem(LAST_ACCOUNT_KEY);
    } catch {
      return null;
    }
  }, []);
  const usable = manualAccounts.filter(
    (a) => kind !== "transfer" || a.id !== targetAccountId,
  );
  const inCurrency = usable.filter((a) => a.currency === preferCurrency);
  const suitable = inCurrency.length ? inCurrency : usable;
  // Спершу власні рахунки: інакше витрата нового члена сім'ї йшла б на чужу картку.
  const own = suitable.filter((a) => a.user_id === me?.id);
  const defaults = own.length ? own : suitable;
  const accountId = accounts.some((a) => a.id === pickedAccountId)
    ? pickedAccountId
    : (suitable.find((a) => a.id === lastAccountId)?.id ??
      defaults[0]?.id ??
      openAccounts[0]?.id ??
      "");
  // Категорія операції: обрана вручну, інакше та, на яку припадає більше товарів,
  // інакше звична для обраного магазину, інакше найчастіша.
  const categoryId =
    [
      pickedCategoryId,
      dominantCategory(items),
      merchantCategory.get(merchantId) ?? "",
    ].find((id) => categories.some((c) => c.id === id)) ??
    // Без історії не вгадуємо: інакше перша ж покупка мовчки йшла б у чужу категорію.
    usual;

  const account = accounts.find((a) => a.id === accountId);
  const target = accounts.find((a) => a.id === targetAccountId);
  const category = categories.find((c) => c.id === categoryId);
  const person = activeCounterparties.find((p) => p.id === counterpartyId);
  const merchant = activeCounterparties.find((m) => m.id === merchantId);
  // Редагування: для операції з банку не міняються тип, сума, рахунок і дата
  // (як у старій формі); у переказу рахунки не змінюються — бекенд цього не вміє.
  const txAccount = transaction
    ? allAccounts.find((a) => a.id === transaction.account_id)
    : undefined;
  const locked = isEdit && !!txAccount?.is_synced;
  const transferEdit = isEdit && kind === "transfer";
  // Операція, що прийшла з банку: сума, дата й опис (нотатка) — від банку;
  // категорію, «Де», товари, теги й актив можна міняти (рішення Vlad).
  const bankOnly = locked && !!transaction?.external_id;
  // Своя нотатка до неї живе окремо від опису банку. Старий сервер її ще не вміє.
  const canNote = !bankOnly || transaction?.user_note !== undefined;
  const needsTargetAmount =
    !isEdit &&
    kind === "transfer" &&
    !!account &&
    !!target &&
    account.currency !== target.currency;

  const reset = () => {
    setKind("expense");
    setAmount("");
    setTargetAmount("");
    setTargetAccountId("");
    setCounterpartyId("");
    setMerchantId("");
    setNote("");
    const now = emptyInitial();
    stamp.current = { date: now.date, time: now.time };
    setDate(now.date);
    setTime(now.time);
    setTagIds([]);
    setAssetId("");
    setNewAsset(null);
    setMileage("");
    setIsService(false);
    setLiters("");
    setFullTank(false);
    setTemplateId(undefined);
    setPhotos([]);
    setItems([]);
    setDiscount(0);
    setFormKey((k) => k + 1);
  };

  const close = () => {
    onOpenChange(false);
    reset();
  };

  const fillFrom = (t: OperationTemplate) => {
    const next = initialFromTemplate(t);
    setKind(next.kind);
    setDebtType(next.debtType);
    setAmount(next.amount);
    setTargetAmount("");
    setCategoryId(next.categoryId);
    setAccountId(next.accountId);
    setTargetAccountId(next.targetAccountId);
    setCounterpartyId(next.counterpartyId);
    setMerchantId(next.merchantId);
    setNote(next.note);
    setTagIds(next.tagIds);
    setAssetId(next.assetId);
    setTemplateId(t.id);
  };

  const fill = (d: OperationDraft) => {
    setKind(d.kind);
    setDebtType(d.debtType);
    setAmount(d.amount);
    setTargetAmount(d.targetAmount);
    setCategoryId(d.categoryId);
    setAccountId(d.accountId);
    setTargetAccountId(d.targetAccountId);
    setCounterpartyId(d.counterpartyId);
    setMerchantId(d.merchantId);
    setDate(d.date);
    setTime(d.time);
    setNote(d.note);
    setTagIds(d.tagIds);
    setAssetId(d.assetId);
    setNewAsset(d.newAsset);
    setMileage(d.mileage);
    setIsService(d.isService);
    setLiters(d.liters ?? "");
    setFullTank(!!d.fullTank);
    setTemplateId(d.templateId);
    setPhotos(d.photos);
    setSurprise(d.surprise ?? null);
    setItems(d.items);
    setDiscount(d.discount);
    setFormKey((k) => k + 1);
  };

  const fillFromDraft = (d: OperationDraft) => {
    fill(d);
    // Якщо вже встигли щось ввести, воно міняється місцями з незавершеним.
    setOffer(unfinished);
    if (d.photoCount > d.photos.length + (d.newAsset?.files.length ?? 0))
      toast("Фото треба додати ще раз");
  };

  const forget = () => {
    if (editKey) writeEdit(editKey, base, undefined);
  };

  const undoChanges = () => {
    fill({ ...original, targetAmount: "", newAsset: null, photos: [], photoCount: 0 });
    setRestored(false);
  };

  // Свайп чи дотик повз панель: зміни не губляться, але й не збережені. В операції
  // про це нагадує її власний екран.
  const hide = (next: boolean) => {
    if (!next && changed && !isEdit && !mutation.isPending) toast("Зміни ще не збережено. Вони чекають, поки ви повернетесь.");
    onOpenChange(next);
  };

  // Форма звільняється, а введене чекає наступного «+».
  const putAside = () => {
    setOffer(latest);
    writeDraft(latest);
    close();
  };

  // Свайп униз лише ховає панель. «Скасувати» з «+» відкладає введене; у формах
  // з готовими даними (чек, повтор) стирає його, бо їх відкривають заново.
  const cancel = () => {
    // Операція вже надсилається: ховаємо панель, а не починаємо другу таку саму.
    if (mutation.isPending) {
      onOpenChange(false);
      return;
    }
    if (isEdit) {
      if (JSON.stringify(items) !== JSON.stringify(original.items) && !window.confirm("Відкинути зміни в товарах?")) return;
      forget();
      onOpenChange(false);
      return;
    }
    if (keepDraft) {
      putAside();
      return;
    }
    if (
      (items.length > 0 || photos.length > 0) &&
      !window.confirm(
        "Скасувати операцію? Введені товари й фото буде втрачено.",
      )
    )
      return;
    forget();
    close();
  };

  const invalidate = (keys: string[]) => {
    for (const key of keys) queryClient.invalidateQueries({ queryKey: [key] });
  };

  // Те, що форма віддала на збереження: правка наявної операції, запис із
  // продовженням на сервері (чек, комуналка) або нова операція через чергу.
  type Saving =
    | { how: "edit"; data: CreateTxData }
    | { how: "direct"; data: CreateTxData | FormData }
    | { how: "queue"; entry: NewEntry; toInbox: boolean };

  const mutation = useMutation({
    mutationKey: SAVE_KEY,
    onMutate: () => {
      if (keepDraft) writeDraft({ ...draft, sending: true });
    },
    mutationFn: async (saving: Saving): Promise<{ id?: string; queued: boolean; names?: NamesAnswer }> => {
      if (saving.how === "edit") {
        const { names } = await updateTransactionApi({ ...saving.data, id: transaction!.id });
        return { queued: false, names };
      }
      if (saving.how === "direct") {
        const created = await createTransactionApi(saving.data);
        if (templateId) await usedTemplateApi(templateId).catch(() => undefined);
        return { id: created?.id, queued: false };
      }
      const result = await submit(saving.entry, () => {
        // Операція вже в черзі на пристрої: ні чернетка, ні попередній запис не потрібні.
        if (keepDraft) writeDraft(offer);
        if (resume) void discard(resume.id);
      });
      return { queued: !result.sent };
    },
    onSuccess: async ({ id, queued, names }, saving) => {
      if (keepDraft) writeDraft(offer);
      forget();
      if (!queued) invalidate(OPERATION_KEYS);
      if (!isEdit) {
        try {
          localStorage.setItem(LAST_ACCOUNT_KEY, accountId);
        } catch {
          // Без збереженого рахунку просто почнемо з першого.
        }
      }
      if (isEdit) {
        queryClient.invalidateQueries({
          queryKey: ["transaction", transaction!.id],
        });
        const chosen = names && counterparties.find((c) => c.id === names.counterparty_id);
        if (!names?.remembered.length) toast.success("Зміни збережено");
        onOpenChange(false);
        if (chosen) offerNames(queryClient, names, chosen.name);
        return;
      }
      if (onCreated) {
        if (id) await onCreated(id);
        onOpenChange(false);
        return;
      }
      if (queued) toast.success(QUEUED);
      else if (saving.how === "queue" && saving.toInbox)
        toast.success("Чек додано в «Чеки»: чекаємо банківську операцію");
      else toast.success("Операцію додано");
      close();
    },
    onError: (error) => {
      if (keepDraft) writeDraft(draft);
      toast.error(errorMessage(error));
    },
  });

  const createPerson = useMutation({
    mutationFn: (data: NewCounterparty) => createCounterpartyApi(data),
    onSuccess: (created) => {
      invalidate(["counterparties"]);
      if (kind === "debt") setCounterpartyId(created.id);
      else setMerchantId(created.id);
      setPicker(null);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  // Фото чека одразу йде в чергу Операції → Чеки; рахунок і суму вкажуть там.
  const photoUpload = useMutation({
    mutationFn: async (photo: File) => {
      const id = recordId();
      return submit<{ id: string }>({
        id,
        lane: "operations",
        method: "post",
        url: "/inbox/photo",
        json: { client_id: id },
        files: [await compressImage(photo)],
        fileField: "file",
        view: { title: "Фото чека", subtitle: "Піде в «Чеки»", amount: 0, currency: "", sign: "" },
      });
    },
    onSuccess: (result) => {
      close();
      if (!result.sent) {
        toast.success(QUEUED);
        return;
      }
      invalidate(["inbox"]);
      toast.success("Фото додано в «Чеки»");
      if (result.data?.id) navigate(`/inbox/${result.data.id}`);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const minor = toMinor(amount);
  const noAccounts = accountsLoaded && openAccounts.length === 0;
  const ready = (() => {
    if (minor <= 0 || !accountId) return false;
    if (kind === "transfer")
      return (
        !!targetAccountId &&
        targetAccountId !== accountId &&
        (!needsTargetAmount || toMinor(targetAmount) > 0)
      );
    if (kind === "debt") return !!counterpartyId;
    return !!categoryId;
  })();

  const withItems = kind === "expense" && items.length > 0;

  // Сума операції йде за товарами; її ще можна виправити вручну.
  const changeItems = (next: DraftItem[], nextDiscount: number) => {
    setItems(next);
    setDiscount(nextDiscount);
    const total = itemsTotal(next, nextDiscount);
    // Нова назва чи категорія суми не міняє.
    if (next.length > 0 && total > 0 && total !== itemsTotal(items, discount) && !locked) setAmount(minorToInput(total));
  };

  const withAsset = kind === "expense" || kind === "income";
  const selectedAsset = withAsset
    ? assets.find((a) => a.id === assetId)
    : undefined;
  const isCar = selectedAsset?.type === "car";
  const asService = isCar && kind === "expense" && isService;
  // Літри могли вже бути в чеку із заправки.
  const canRefuel = isCar && kind === "expense" && !isService;
  const shownLiters = liters || (canRefuel ? fuelLiters(items) : "");
  const litersNumber = canRefuel && shownLiters ? parseDecimal(shownLiters) : 0;
  const fuel = litersNumber > 0 ? { liters: litersNumber, full_tank: fullTank } : {};
  const sendNewAsset = kind === "expense" && newAsset ? newAsset : null;
  // Як у старій формі: витрата з фото на синхронізованому рахунку — у «Чеки».
  // Від кого можна сховати подарунок, залежить від рахунку: його власник усе бачить у банку.
  const toSurprise = !isEdit && kind === "expense" ? surprisePeople(family, me?.id, account) : [];
  const hiddenFrom = surprise?.people.filter((id) => toSurprise.some((u) => u.id === id)) ?? [];
  const hidden = surprise && hiddenFrom.length > 0 && surprise.until >= firstDay() ? { ...surprise, people: hiddenFrom } : null;

  const toInbox =
    !isEdit && kind === "expense" && !!account?.is_synced && photos.length > 0;

  const save = () => {
    if (isEdit && transaction) {
      mutation.mutate({
        how: "edit",
        data: {
          // Половину переказу бекенд визначає сам; рахунок — той самий.
          type:
            kind === "transfer"
              ? "transfer"
              : kind === "debt"
                ? debtType
                : kind,
          account_id: kind === "transfer" ? transaction.account_id : accountId,
          category_id:
            kind === "expense" || kind === "income" ? categoryId : undefined,
          counterparty_id:
            kind === "debt"
              ? counterpartyId
              : kind !== "transfer" && merchantId
                ? merchantId
                : undefined,
          amount: minor,
          date: new Date(`${date}T${time || "12:00"}:00`).getTime(),
          note: bankOnly ? (transaction.note ?? "") : note.trim(),
          user_note: bankOnly && canNote ? note.trim() : undefined,
          items: withItems
            ? toApiItems(
                items,
                discount,
                categoryId,
                original.discountName,
                original.discountSourceId,
              )
            : [],
          tag_ids: tagIds,
          asset_id: withAsset && assetId ? assetId : null,
          mileage: isCar && mileage ? Number(mileage) : undefined,
          is_service: asService,
          ...fuel,
          // Стара форма тут скидала прапорець, і прощений борг знову рухав баланс.
          is_forgiveness: transaction.is_forgiveness,
        },
      });
      return;
    }
    if (toInbox && hidden) {
      toast.error("Чек із фото чекав би в «Чеках», і його побачили б усі. Приберіть фото або сюрприз.");
      return;
    }
    if (toInbox && photos.length > 1) {
      toast.error("Для «Чеків» поки можна додати лише одне фото чека.");
      return;
    }
    const timestamp = new Date(`${date}T${time || "12:00"}:00`).getTime();
    const payload: CreateTxData = {
      type: kind === "debt" ? debtType : kind,
      account_id: accountId,
      target_account_id: kind === "transfer" ? targetAccountId : undefined,
      target_amount: needsTargetAmount ? toMinor(targetAmount) : undefined,
      category_id:
        kind === "expense" || kind === "income" ? categoryId : undefined,
      counterparty_id:
        kind === "debt"
          ? counterpartyId
          : kind !== "transfer" && merchantId
            ? merchantId
            : undefined,
      amount: minor,
      date: timestamp,
      note: note.trim(),
      items: withItems ? toApiItems(items, discount, categoryId) : undefined,
      tag_ids: tagIds.length ? tagIds : undefined,
      asset_id: withAsset && assetId ? assetId : undefined,
      mileage: isCar && mileage ? Number(mileage) : undefined,
      is_service: asService || undefined,
      ...fuel,
      surprise_for: hidden?.people,
      surprise_until: hidden?.until,
    };

    const id = recordId();
    // Рядок у списку «Чекають на звʼязок».
    const where =
      kind === "transfer" ? `${account?.name} → ${target?.name}` : [account?.name, dayLabel(date).toLowerCase()].filter(Boolean).join(" · ");
    const queued = {
      id,
      lane: "operations" as const,
      method: "post" as const,
      view: {
        title:
          kind === "transfer" ? "Переказ" : (kind === "debt" ? person : merchant)?.name || note.trim() || categoryLabel(allCategories as Category[], categoryId) || "Операція",
        subtitle: where,
        amount: minor,
        currency: account?.currency ?? "UAH",
        sign:
          kind === "transfer"
            ? ("" as const)
            : kind === "income" || (kind === "debt" && (debtType === "loan_repay" || debtType === "debt_take"))
              ? ("+" as const)
              : ("−" as const),
      },
      draft: { ...draft, accountId, categoryId, photos: [], newAsset: draft.newAsset && { ...draft.newAsset, files: [] } },
      templateId: templateId || undefined,
    };

    if (toInbox) {
      const json = {
        client_id: id,
        selected_account_id: accountId,
        total: payload.amount,
        occurred_at: payload.date,
        note: payload.note,
        counterparty_id: payload.counterparty_id,
        category_id: payload.category_id,
        items: payload.items,
      };
      mutation.mutate({
        how: "queue",
        toInbox: true,
        entry: { ...queued, url: "/inbox/photo", json, files: [photos[0]], fileField: "file" },
      });
      return;
    }

    const files = [...(sendNewAsset?.files ?? []), ...photos];
    const json = {
      ...payload,
      new_asset: sendNewAsset
        ? {
            name: sendNewAsset.name,
            type: sendNewAsset.type,
            warranty_end: sendNewAsset.warranty_end ?? 0,
            mileage: sendNewAsset.mileage ?? 0,
            serial_number: "",
            note: "",
          }
        : undefined,
    };
    // Далі сервер одразу щось робить із новою операцією (привʼязує чек, позначає
    // рахунок сплаченим), тож відкласти її на потім не можна.
    if (onCreated) {
      if (!files.length) {
        mutation.mutate({ how: "direct", data: json });
        return;
      }
      const data = new FormData();
      data.append("json", JSON.stringify(json));
      files.forEach((file) => data.append("files", file));
      mutation.mutate({ how: "direct", data });
      return;
    }
    mutation.mutate({
      how: "queue",
      toInbox: false,
      entry: {
        ...queued,
        url: "/transactions",
        json: { ...json, client_id: id },
        files,
        assetFiles: sendNewAsset?.files.length ?? 0,
      },
    });
  };

  // Прийшли виправити один товар: зберігаємо звідси, без проміжної форми.
  const saveItems = () => {
    if (mutation.isPending) return;
    if (changed) save();
    else onOpenChange(false);
  };

  // «Фото чека» без введених даних — одразу в «Чеки» (як «лише фото» у старій
  // формі); якщо операцію вже почали заповнювати — фото прикріплюється до неї.
  const startedFilling = minor > 0 || items.length > 0;
  const attachPhotos = async (files: File[]) => {
    if (!files.length) return;
    try {
      const compressed = await Promise.all(
        files.map((file) => compressImage(file)),
      );
      setPhotos((prev) => [...prev, ...compressed]);
      toast.success("Фото додано до операції");
    } catch {
      toast.error("Не вдалося обробити фото");
    }
  };
  const onPhoto = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (!files.length) return;
    if (startedFilling || photos.length > 0) void attachPhotos(files);
    else photoUpload.mutate(files[0]);
  };

  // Кнопка пояснює, чого бракує, замість мовчки бути неактивною.
  const saveLabel = (() => {
    if (mutation.isPending) return "Збереження…";
    if (isEdit && ready) return "Зберегти зміни";
    if (toInbox && ready) return "Зберегти в «Чеки»";
    if (!accountId) return "Оберіть рахунок";
    if (minor <= 0) return "Введіть суму";
    if (kind === "transfer" && !targetAccountId) return "Оберіть, куди";
    if (kind === "transfer" && targetAccountId === accountId)
      return "Оберіть різні рахунки";
    if (needsTargetAmount && toMinor(targetAmount) <= 0)
      return "Введіть отриману суму";
    if (kind === "debt" && !counterpartyId) return "Оберіть людину";
    if ((kind === "expense" || kind === "income") && !categoryId)
      return "Оберіть категорію";
    return "Зберегти";
  })();

  // Enter, поки чогось бракує, веде саме туди: «250 ⏎ прод ⏎ ⏎» — і готово.
  const fillNext = () => {
    if (mutation.isPending || minor <= 0) return;
    if (!accountId) setPicker("account");
    else if (kind === "transfer" && !needsTargetAmount) setPicker("target");
    else if (kind === "debt" && !counterpartyId) setPicker("person");
    else if ((kind === "expense" || kind === "income") && !categoryId) setPicker("category");
  };

  const itemsSum = itemsTotal(items, discount);
  const itemsMismatch = withItems && itemsSum > 0 && minor !== itemsSum;

  const dayLabel = (date: string) => {
    const today = format(new Date(), "yyyy-MM-dd");
    const yesterday = format(subDays(new Date(), 1), "yyyy-MM-dd");
    if (date === today) return "Сьогодні";
    if (date === yesterday) return "Вчора";
    return format(
      new Date(`${date}T12:00:00`),
      date.slice(0, 4) === today.slice(0, 4) ? "dd.MM" : "dd.MM.yyyy",
    );
  };

  const detailsSummary = (() => {
    const parts = [`${dayLabel(date)}, ${time}`];
    if (tagIds.length) parts.push(`теги: ${tagIds.length}`);
    if (sendNewAsset) parts.push(sendNewAsset.name);
    else if (selectedAsset) parts.push(selectedAsset.name);
    if (photos.length) parts.push(`фото: ${photos.length}`);
    if (hidden) parts.push("сюрприз");
    return parts.join(" · ");
  })();

  const symbolOf = (a?: { currency: string }) =>
    a ? CURRENCY_SYMBOLS[a.currency] || a.currency : "₴";
  const symbol = symbolOf(account);
  const offerText = offer && [
    offer.amount.trim() && `${offer.amount.trim()} ${symbolOf(allAccounts.find((a) => a.id === offer.accountId) ?? account)}`,
    offer.note.trim() ||
      counterparties.find((c) => c.id === (offer.merchantId || offer.counterpartyId))?.name ||
      categoryLabel(allCategories as Category[], offer.categoryId),
    dayLabel(offer.date).toLowerCase(),
  ].filter(Boolean).join(" · ");
  const accountLabel = kind === "transfer" ? "Звідки" : "Рахунок";

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={hide}
        onCancel={cancel}
        onIncomplete={fillNext}
        firstField={keepDraft ? amountInput : undefined}
        title={title ?? (isEdit ? "Редагування" : "Нова операція")}
        footer={
          noAccounts ? (
            <PrimaryButton type="button" onClick={() => setAddingAccount(true)}>
              Додати рахунок
            </PrimaryButton>
          ) : (
            <PrimaryButton
              type="button"
              disabled={!ready || mutation.isPending}
              onClick={save}
            >
              {saveLabel}
            </PrimaryButton>
          )
        }
      >
        <input
          ref={photoInput}
          type="file"
          accept="image/*"
          hidden
          onChange={onPhoto}
        />
        <input
          ref={morePhotosInput}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            const files = Array.from(e.target.files || []);
            e.target.value = "";
            void attachPhotos(files);
          }}
        />
        {!isEdit && !prefill && !resume && (
          <QuickActions $count={templates.length > 0 ? 3 : 2}>
            <QuickAction
              type="button"
              disabled={photoUpload.isPending}
              onClick={() => photoInput.current?.click()}
            >
              <HiOutlineCamera size={20} aria-hidden="true" />
              {photoUpload.isPending ? "Завантаження…" : "Фото чека"}
            </QuickAction>
            <QuickAction
              type="button"
              onClick={() => {
                if (keepDraft) putAside();
                else close();
                onUpload();
              }}
            >
              <HiOutlineDocumentArrowUp size={20} aria-hidden="true" />
              {templates.length > 0 ? "Файл" : "Завантажити файл"}
            </QuickAction>
            {templates.length > 0 && (
              <QuickAction type="button" onClick={() => setPicker("template")}>
                <HiOutlineBookmark size={20} aria-hidden="true" />
                Шаблон
              </QuickAction>
            )}
          </QuickActions>
        )}

        {noAccounts && (
          <Hint style={{ margin: 0 }}>
            Спершу додайте рахунок: картку, готівку чи заощадження. На нього
            запишеться операція.
          </Hint>
        )}
        {receiptPhoto && (
          <ReceiptPhoto
            type="button"
            $open={photoExpanded}
            aria-expanded={photoExpanded}
            aria-label={photoExpanded ? "Згорнути фото чека" : "Збільшити фото чека"}
            onClick={() => setPhotoExpanded((v) => !v)}
          >
            <img src={receiptPhoto} alt="" />
          </ReceiptPhoto>
        )}

        {/* Переказ не можна перетворити на іншу операцію і навпаки (бекенд). */}
        {!locked && !transferEdit && (
          <Segmented
            label="Тип операції"
            value={kind}
            onChange={setKind}
            options={[
              { value: "expense", label: "Витрата" },
              { value: "income", label: "Дохід" },
              ...(isEdit
                ? []
                : [{ value: "transfer" as const, label: "Переказ" }]),
              { value: "debt", label: "Борг" },
            ]}
          />
        )}

        <AmountField>
          <AmountInput
            ref={amountInput}
            autoFocus={!isMobile && !isEdit}
            data-lone=""
            $size={groupDigits(amount).length > 9 ? 38 : 48}
            $chars={Math.max(1, groupDigits(amount).length)}
            type="text"
            inputMode="decimal"
            aria-label="Сума"
            placeholder="0"
            disabled={locked}
            {...numberField(amount, setAmount)}
          />
          <CurrencyMark>{symbol}</CurrencyMark>
        </AmountField>

        {offer && !mutation.isPending && (
          <Unfinished>
            <button type="button" onClick={() => fillFromDraft(offer)}>
              <span>
                <b>{UNFINISHED[offer.kind]}</b>
                <small>{offer.sending ? `${offerText}. Могла вже записатися, перевірте` : offerText}</small>
              </span>
              <em>Продовжити</em>
            </button>
            <button type="button" aria-label="Прибрати незавершену операцію" onClick={() => setOffer(undefined)}>
              <HiXMark size={20} aria-hidden="true" />
            </button>
          </Unfinished>
        )}

        {restored && changed && (
          <Unfinished role="status">
            <p>
              <b>Повернули незбережені зміни</b>
            </p>
            <button type="button" onClick={undoChanges}>
              Відкинути
            </button>
          </Unfinished>
        )}

        {itemsMismatch && (
          <MismatchHint>
            Товари на{" "}
            {formatMoney(itemsSum, account?.currency || "UAH", language)} — сума
            інша.{" "}
            <button
              type="button"
              onClick={() => setAmount(minorToInput(itemsSum))}
            >
              Взяти суму товарів
            </button>
          </MismatchHint>
        )}

        {(kind === "expense" || kind === "income") && chips.length > 0 && (
          <ChipRow role="group" aria-label="Часті категорії">
            {chips.map((c) => (
              <Chip
                key={c.id}
                type="button"
                $active={c.id === categoryId}
                aria-pressed={c.id === categoryId}
                onClick={() => setCategoryId(c.id)}
              >
                {categoryLabel(categories, c.id)}
              </Chip>
            ))}
          </ChipRow>
        )}

        {kind === "debt" && (
          <ChipRow role="group" aria-label="Що сталося">
            {DEBT_TYPES.map((d) => (
              <Chip
                key={d.value}
                type="button"
                $active={d.value === debtType}
                aria-pressed={d.value === debtType}
                onClick={() => setDebtType(d.value)}
              >
                {d.label}
              </Chip>
            ))}
          </ChipRow>
        )}

        <Group>
          {(kind === "expense" || kind === "income") && (
            <Row
              onClick={() => setPicker("category")}
              title="Категорія"
              trailing={
                <CategoryValue categories={categories} id={category?.id} />
              }
              chevron
            />
          )}
          {(kind === "expense" || kind === "income") && (
            <Row
              onClick={() => setPicker("merchant")}
              title={kind === "expense" ? "Де" : "Від кого"}
              trailing={<CounterpartyValue cp={merchant} />}
              chevron
            />
          )}
          {kind === "debt" && (
            <Row
              onClick={() => setPicker("person")}
              title="Хто"
              trailing={<CounterpartyValue cp={person} empty="Оберіть" />}
              chevron
            />
          )}
          <Row
            onClick={
              locked || transferEdit ? undefined : () => setPicker("account")
            }
            title={accountLabel}
            trailing={<AccountValue account={account} />}
            chevron={!locked && !transferEdit}
          />
          {kind === "transfer" && (
            <Row
              onClick={transferEdit ? undefined : () => setPicker("target")}
              title="Куди"
              trailing={<AccountValue account={target} />}
              chevron={!transferEdit}
            />
          )}
          {needsTargetAmount && (
            <Row
              title={`Отримано, ${CURRENCY_SYMBOLS[target!.currency] || target!.currency}`}
              trailing={
                <FieldInput
                  type="text"
                  inputMode="decimal"
                  aria-label="Отримана сума"
                  placeholder="0"
                  {...numberField(targetAmount, setTargetAmount)}
                />
              }
            />
          )}
        </Group>

        {/* Деталі — окремою групою, щоб головне читалось одним поглядом. */}
        {
          <Group>
            {kind === "expense" && (
              <Row
                onClick={() => setPicker("items")}
                title="Товари"
                trailing={
                  <Meta>
                    {items.length > 0
                      ? `${items.length} · ${formatMoney(itemsTotal(items, discount), account?.currency || "UAH", language)}`
                      : "Ввести чек"}
                  </Meta>
                }
                chevron
              />
            )}
            {canNote && (
              <Row
                title="Нотатка"
                trailing={
                  <FieldInput
                    type="text"
                    aria-label="Нотатка"
                    placeholder="Необовʼязково"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                }
              />
            )}
            <Row
              onClick={() => setDetailsOpen(true)}
              title="Більше"
              trailing={<SummaryMeta>{detailsSummary}</SummaryMeta>}
              chevron
            />
          </Group>
        }

        {bankOnly ? (
          <Hint>
            Операція з банку: сума, дата й опис приходять з банку. Категорію,
            «Де», {canNote && "нотатку, "}товари, теги й актив можна змінити.
          </Hint>
        ) : (
          locked && (
            <Hint>
              Рахунок синхронізується з банком: суму, рахунок, дату й тип
              змінити не можна.
            </Hint>
          )
        )}
        {transferEdit && (
          <Hint>
            Рахунки переказу не змінюються — щоб змінити, видаліть переказ і
            створіть заново.
          </Hint>
        )}
        {toInbox && (
          <Hint>
            Рахунок синхронізується з банком: чек з фото чекатиме в «Чеках» на
            банківську операцію і прив'яжеться до неї.
          </Hint>
        )}
      </Sheet>

      <Sheet
        nested
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
        title="Більше"
        hideCancel
        trailing={
          <SheetTextButton
            type="button"
            $bold
            onClick={() => setDetailsOpen(false)}
          >
            Готово
          </SheetTextButton>
        }
      >
        <Group>
          <Row
            title="Дата"
            trailing={
              <DateTime>
                <DateInput
                  type="date"
                  aria-label="Дата"
                  disabled={locked}
                  value={date}
                  max={format(new Date(), "yyyy-MM-dd")}
                  onChange={(e) => e.target.value && setDate(e.target.value)}
                />
                <DateInput
                  type="time"
                  aria-label="Час"
                  disabled={locked}
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                />
              </DateTime>
            }
          />
          <Row
            onClick={() => setPicker("tags")}
            title="Теги"
            trailing={
              <Meta>
                {tagIds.length
                  ? tags
                      .filter((t) => tagIds.includes(t.id))
                      .map((t) => t.name)
                      .join(", ") || `${tagIds.length}`
                  : "Немає"}
              </Meta>
            }
            chevron
          />
          {withAsset && (
            <Row
              onClick={() => setPicker("asset")}
              title="Актив"
              trailing={
                <Meta>
                  {sendNewAsset
                    ? `Новий: ${sendNewAsset.name}`
                    : (selectedAsset?.name ?? "Немає")}
                </Meta>
              }
              chevron
            />
          )}
          {isCar && (
            <Row
              title="Пробіг, км"
              trailing={
                <FieldInput
                  type="text"
                  inputMode="numeric"
                  aria-label="Пробіг"
                  placeholder={`Поточний ${selectedAsset?.mileage ?? 0}`}
                  {...numberField(mileage, setMileage, "whole")}
                />
              }
            />
          )}
          {canRefuel && (
            <Row
              title="Пальне, л"
              trailing={<FieldInput type="text" inputMode="decimal" aria-label="Пальне, літри" placeholder="Якщо заправка" {...numberField(shownLiters, setLiters)} />}
            />
          )}
          {canRefuel && litersNumber > 0 && (
            <Row title="Повний бак" trailing={<Switch label="Повний бак" checked={fullTank} onChange={setFullTank} />} />
          )}
          {isCar && kind === "expense" && !(litersNumber > 0) && (
            <Row
              title="Це планове ТО"
              trailing={<Switch label="Це планове ТО" checked={isService} onChange={setIsService} />}
            />
          )}
          {!isEdit && photos.length > 0 && (
            <Row
              onClick={() => setPicker("photos")}
              title="Фото"
              trailing={<Meta>{photos.length}</Meta>}
              chevron
            />
          )}
          {toSurprise.length > 0 && (
            <Row
              onClick={() => setPicker("surprise")}
              title="Сюрприз"
              trailing={<Meta>{hidden ? `до ${surpriseDay(hidden.until)}` : "Ні"}</Meta>}
              chevron
            />
          )}
        </Group>
        {isCar && (mileage || asService) && (
          <Hint>
            {asService
              ? `Від цієї дати${mileage ? " й пробігу" : ""} рахуватиметься наступне ТО.${mileage ? "" : " Вкажіть пробіг, щоб рахувати й за кілометрами."}`
              : Number(mileage) > (selectedAsset?.mileage ?? 0)
                ? "Новий пробіг зʼявиться в картці авто."
                : `Старий запис: менше поточного пробігу (${(selectedAsset?.mileage ?? 0).toLocaleString("uk-UA")}\u00a0км).`}
          </Hint>
        )}
        {litersNumber > 0 && (
          <Hint>
            {!mileage ? "Вкажіть пробіг: витрату на 100 км рахуємо між двома повними баками." : fullTank ? "Витрата на 100 км буде в картці авто." : "Ці літри врахуємо до наступного повного бака."}
          </Hint>
        )}
        <TagPicker
          open={picker === "tags"}
          onOpenChange={(next) => !next && setPicker(null)}
          value={tagIds}
          onChange={setTagIds}
        />
        <AssetPicker
          open={picker === "asset"}
          onOpenChange={(next) => !next && setPicker(null)}
          assetId={assetId}
          newAsset={newAsset}
          canCreate={!isEdit && kind === "expense"}
          operationDate={new Date(`${date}T12:00:00`).getTime()}
          onChange={(id, created) => {
            setAssetId(id);
            setNewAsset(created);
            setMileage("");
            setIsService(false);
            setLiters("");
            setFullTank(false);
          }}
        />
        <PhotosSheet
          open={picker === "photos"}
          onOpenChange={(next) => !next && setPicker(null)}
          photos={photos}
          onRemove={(index) => {
            const next = photos.filter((_, i) => i !== index);
            setPhotos(next);
            if (!next.length) setPicker(null);
          }}
          onAdd={() => morePhotosInput.current?.click()}
        />
        {picker === "surprise" && (
          <SurpriseSheet
            nested
            people={toSurprise}
            value={hidden}
            onClose={() => setPicker(null)}
            onSave={(value) => {
              setSurprise(value);
              setPicker(null);
            }}
          />
        )}
      </Sheet>

      {addingAccount && (
        <AccountSheet
          nested
          open
          onOpenChange={(next) => !next && setAddingAccount(false)}
          onCreated={(created) => setAccountId(created.id)}
        />
      )}
      <TemplatePicker
        open={picker === "template"}
        onOpenChange={(next) => !next && setPicker(null)}
        templates={templates}
        accounts={allAccounts}
        language={language}
        onSelect={fillFrom}
      />
      <CategoryPicker
        open={picker === "category"}
        onOpenChange={(next) => !next && setPicker(null)}
        categories={categories}
        value={categoryId}
        onSelect={setCategoryId}
        frequent={frequent.map((c) => c.id)}
      />
      <AccountPicker
        open={picker === "account" || picker === "target"}
        onOpenChange={(next) => !next && setPicker(null)}
        title={picker === "target" ? "Куди" : accountLabel}
        accounts={
          picker === "target"
            ? accounts.filter((a) => a.id !== accountId)
            : openAccounts
        }
        users={users}
        currentUserId={me?.id}
        value={picker === "target" ? targetAccountId : accountId}
        onSelect={picker === "target" ? setTargetAccountId : setAccountId}
        language={language}
      />
      <ItemsSheet
        key={formKey}
        open={picker === "items"}
        onOpenChange={(next) => !next && setPicker(null)}
        // Після видалення чи додавання товару номер рядка вказував би вже не на той.
        startIndex={formKey === 0 && init.items.length === original.items.length ? startItem : undefined}
        doneLabel={startItem !== undefined && ready ? (mutation.isPending ? "Збереження…" : "Зберегти") : undefined}
        onDone={startItem !== undefined && ready ? saveItems : undefined}
        items={items}
        discount={discount}
        onChange={changeItems}
        known={knownItems}
        categories={categories}
        mainCategoryId={categoryId}
        currency={account?.currency || "UAH"}
        language={language}
      />
      <CounterpartyPicker
        open={picker === "person" || picker === "merchant"}
        onOpenChange={(next) => !next && setPicker(null)}
        title={
          picker === "merchant"
            ? kind === "expense"
              ? "Де"
              : "Від кого"
            : "Хто"
        }
        counterparties={activeCounterparties}
        usage={picker === "merchant" ? merchantUsage : debtUsage}
        typeOrder={
          kind === "debt"
            ? ["person", "other", "shop"]
            : kind === "income"
              ? ["other", "person", "shop"]
              : ["shop", "other", "person"]
        }
        value={picker === "merchant" ? merchantId : counterpartyId}
        onSelect={picker === "merchant" ? setMerchantId : setCounterpartyId}
        onClear={picker === "merchant" ? () => setMerchantId("") : undefined}
        guess={picker === "merchant" ? guess : undefined}
        onCreate={(data) => createPerson.mutate(data)}
        isCreating={createPerson.isPending}
      />
    </>
  );
}
