import { useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";

import { closeTransaction } from "../../../desktop/openTransaction";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { uk } from "date-fns/locale";
import toast from "react-hot-toast";
import axios from "axios";
import styled from "styled-components";
import {
  HiArrowsRightLeft,
  HiOutlineArrowPath,
  HiOutlineBookmark,
  HiOutlineBriefcase,
  HiExclamationTriangle,
  HiOutlineArrowTopRightOnSquare,
  HiOutlineCamera,
  HiOutlineClock,
  HiOutlineGift,
  HiOutlineListBullet,
  HiOutlineUser,
  HiPlus,
} from "react-icons/hi2";

import type { TransactionFull } from "./transactionFull";
import { HistorySheet } from "./HistorySheet";
import { SurpriseSheet } from "./SurpriseSheet";
import { surpriseDay, surpriseOf, surprisePeople, type Surprise } from "./surprise";
import { useSettings } from "../../../context/SettingsContext";
import { useUserRole } from "../../../hooks/useUserRole";
import { getAccountsApi } from "../../../services/apiAccounts";
import { getUsersApi } from "../../../services/apiUsers";
import { getCategoriesApi } from "../../../services/apiCategories";
import { getCounterpartiesApi } from "../../../services/apiCounterparties";
import { guessCounterpartyApi } from "../../../services/apiCounterpartyNames";
import { confirmGuess } from "../../../mobile/bankNames";
import type { Counterparty } from "../../../types";
import { getTransactionLinkApi } from "../../../services/apiInvest";
import {
  deleteReceiptApi,
  deleteTransactionApi,
  deleteTransactionPhotoApi,
  getLinkedReceiptSourcesApi,
  getTransactionApi,
  setSurpriseApi,
  unlinkReceiptSourceApi,
  uploadReceiptApi,
} from "../../../services/apiTransactions";
import {
  useTransactionItem,
  type TransactionListItem,
} from "../../../hooks/Transactions/useTransactionItem";
import { compressImage } from "../../../utils/compressor";
import { safeExternalUrl } from "../../../utils/safeUrl";
import { AvatarBadge, AvatarFace } from "../../../mobile/ui/Avatar";
import { CategoryValue } from "../../../mobile/ui/PickedValue";
import { avatarOf } from "../../../mobile/ui/avatarKeys";
import { formatMoney, getUploadedFileUrl } from "../../../utils/helpers";
import { isDiscountItem } from "../../../components/transactions/form/itemUtils";
import { AccountTile } from "../../../mobile/accountTile";
import { plural } from "../../../mobile/plural";
import { lineText } from "../../../mobile/lineText";
import { categoryLabel } from "../../../mobile/categoryLabel";
import { Section, Group, Row, Amount, Meta } from "../../../mobile/ui/Group";
import { ScreenState } from "../../../mobile/ui/Loader";
import { MoreMenu } from "../../../mobile/ui/MoreMenu";
import { deleteIcon, editIcon } from "../../../mobile/ui/menuIcons";
import { NavBar } from "../../../mobile/ui/NavBar";
import {
  ConfirmSheet,
  type ConfirmAction,
} from "../../../mobile/ui/ConfirmSheet";
import { PhotoViewer } from "../../../mobile/ui/PhotoViewer";
import { Tile } from "../../../mobile/ui/Tile";
import { AddSheet } from "../AddSheet/AddSheet";
import { CategoryPicker } from "../AddSheet/Pickers";
import { useAsked } from "../../../hooks/useAsked";
import { AssetOffers } from "../Assets/AssetOffers";
import { BookOffers } from "../Books/BookOffers";
import { afterReceipt } from "../Inbox/afterReceipt";
import { ingestReceiptFileApi, linkInboxTransactionApi } from "../../../services/apiInbox";
import { useCategoryReview } from "../../../hooks/useCategoryReview";
import { hasUnsavedEdit } from "../AddSheet/draft";
import { initialForRepeat } from "../AddSheet/editState";
import { templateFromTransaction } from "../Templates/templates";
import { TemplateSheet } from "../Templates/TemplateSheet";
import { Page, Body, DetailHero, Note } from "../../../mobile/ui/Page";

// Операція в стилі iOS: шапка із сумою, фото, деталі, товари, чек.
// Усе, що вміла стара сторінка (TransactionPage + TransactionDetails), — тут.

const TYPE_LABEL: Record<string, string> = {
  expense: "Витрата",
  income: "Дохід",
  transfer: "Переказ",
  transfer_out: "Переказ",
  transfer_in: "Переказ",
  loan_give: "Я позичив",
  loan_repay: "Мені повернули",
  debt_take: "Я взяв у борг",
  debt_repay: "Я повернув",
};
const INCOMING = new Set(["income", "transfer_in", "loan_repay", "debt_take"]);
const DEBT = new Set(["loan_give", "loan_repay", "debt_take", "debt_repay"]);

const Exchange = styled.div`
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 8px;
  padding: 14px 16px;
  border-radius: var(--m-radius-group);
  background: var(--m-surface);

  & > div:last-child {
    text-align: right;
  }

  small {
    display: block;
    font-size: 14px;
    color: var(--m-label-2);
  }

  strong {
    font-size: 17px;
    font-variant-numeric: tabular-nums;
  }
`;

const Rate = styled.p`
  margin: -20px 0 0;
  font-size: 14px;
  color: var(--m-label-2);
`;

const Photos = styled.div`
  display: flex;
  gap: 8px;
  margin: 0 calc(-1 * var(--m-gutter));
  padding: 0 var(--m-gutter);
  overflow-x: auto;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
`;

const PhotoThumb = styled.button`
  flex: 0 0 auto;
  width: 88px;
  height: 88px;
  padding: 0;
  border: none;
  border-radius: 12px;
  overflow: hidden;
  background: var(--m-fill);
  cursor: pointer;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
`;

const AddPhoto = styled(PhotoThumb)`
  display: grid;
  place-items: center;
  background: var(--m-surface);
  color: var(--m-accent);

  &:disabled {
    color: var(--m-label-3);
  }
`;

const Chips = styled.span`
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 4px;
  max-width: 220px;
`;

const TagChip = styled.span<{ $color: string }>`
  padding: 2px 8px;
  border-radius: 10px;
  font-size: 13px;
  color: color-mix(in oklab, ${(p) => p.$color} var(--m-tile-mix), var(--m-tile-ink));
  background: color-mix(in srgb, ${(p) => p.$color} 14%, transparent);
`;

// Курс у звичному напрямку: «1 USD ≈ 41,0000 UAH», а не «1 UAH ≈ 0,0244 USD».
function rateText(
  fromAmount: number,
  fromCurrency: string,
  toAmount: number,
  toCurrency: string,
) {
  const forward = toAmount / fromAmount;
  const [unit, rate, other] =
    forward >= 1
      ? [fromCurrency, forward, toCurrency]
      : [toCurrency, fromAmount / toAmount, fromCurrency];
  return `1 ${unit} ≈ ${rate.toFixed(4).replace(".", ",")} ${other}`;
}

const errorMessage = (error: unknown) =>
  axios.isAxiosError(error)
    ? error.response?.data?.error || error.message
    : "Щось пішло не так";

/** id — операція, показана поруч зі стрічкою на ПК без власної адреси. */
const isReceiptFile = (file: File) => /\.(xml|pdf)$/i.test(file.name) || /\b(xml|pdf)$/.test(file.type);

export default function MobileTransaction({ id }: { id?: string }) {
  const { transactionId: routeId = "" } = useParams();
  const transactionId = id ?? routeId;
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { language, currency: baseCurrency } = useSettings();
  const photoInput = useRef<HTMLInputElement>(null);

  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [confirm, setConfirm] = useState<null | {
    message: string;
    actions: ConfirmAction[];
  }>(null);
  const [editing, setEditing] = useState<false | "all" | "items" | number>(false);
  const review = useCategoryReview();
  const [pickingCategory, setPickingCategory] = useAsked("category");
  const [repeating, setRepeating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [hiding, setHiding] = useState(false);
  const [history, setHistory] = useState(false);

  const {
    data: tx,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["transaction", transactionId],
    queryFn: () => getTransactionApi(transactionId) as Promise<TransactionFull>,
    enabled: !!transactionId,
  });
  const { data: categories = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: getCategoriesApi,
  });
  const { data: accounts = [] } = useQuery({
    queryKey: ["accounts"],
    queryFn: getAccountsApi,
  });
  const { data: receiptSources = [] } = useQuery({
    queryKey: ["transaction", transactionId, "receipt-sources"],
    queryFn: () => getLinkedReceiptSourcesApi(transactionId),
    enabled: !!tx && !tx.surprise,
  });
  const { data: family = [] } = useQuery({ queryKey: ["users"], queryFn: getUsersApi });

  // Банк написав імʼя, схоже на когось із довідника: питаємо, а не ставимо самі.
  const { data: guessId } = useQuery({
    queryKey: ["counterparty-guess", transactionId],
    queryFn: () => guessCounterpartyApi(transactionId),
    enabled: !!tx?.bank_name && !tx.counterparty_id && /^(expense|income)$/i.test(tx.type ?? ""),
    retry: false,
  });
  const { data: counterparties = [] } = useQuery({
    queryKey: ["counterparties"],
    queryFn: getCounterpartiesApi,
    enabled: !!guessId,
  });
  const agree = useMutation({ mutationFn: (cp: Counterparty) => confirmGuess(queryClient, tx!, cp) });

  // Переказ в інвестиції (замість рахунку-партнера) чи виплата з них: яка це операція там.
  const { isStartupper, user: me } = useUserRole();
  const { data: invested } = useQuery({
    queryKey: ["invest", "transaction", transactionId],
    queryFn: () => getTransactionLinkApi(transactionId),
    enabled: !isStartupper && /^(transfer|income)/.test(tx?.type?.toLowerCase() ?? "") && !tx?.related_transaction,
  });

  // Ті самі назва, іконка й логотип, що й у рядку списку операцій.
  const view = useTransactionItem({
    transaction: (tx ?? {
      id: "",
      amount: 0,
      type: "expense",
      date: 0,
    }) as TransactionListItem,
    categories,
    accounts: accounts,
    baseCurrency,
    language,
  });

  const refresh = () => {
    for (const key of [
      "transaction",
      "transactions",
      "transactions-infinite",
      "accounts",
      "account",
      "stats",
      "inbox",
      "assets",
      "asset",
      "reminders",
    ]) {
      queryClient.invalidateQueries({ queryKey: [key] });
    }
  };
  const back = () => closeTransaction(navigate, location);

  const remove = useMutation({
    mutationFn: () => deleteTransactionApi(transactionId),
    onSuccess: () => {
      toast.success("Операцію видалено");
      refresh();
      // Поруч зі стрічкою просто зʼявиться наступна операція.
      if (id) return;
      // На ПК операція відкрита поверх іншого екрана: повертаємось на нього.
      if (location.state?.background) back();
      else navigate("/transactions", { replace: true });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const addPhotos = useMutation({
    mutationFn: async (files: File[]) => {
      for (const file of files)
        await uploadReceiptApi({
          id: transactionId,
          file: await compressImage(file),
        });
    },
    onSuccess: () => {
      toast.success("Фото додано");
      queryClient.invalidateQueries({
        queryKey: ["transaction", transactionId],
      });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  // Чек може бути і фото, і файлом: з XML чи PDF сервер сам дістане позиції.
  const addReceipt = useMutation({
    mutationFn: async (file: File) => {
      const entry = await ingestReceiptFileApi(file);
      const linkedTo = entry.matched_transaction_id;
      if (entry.status === "linked" && linkedTo) return { entry, linked: linkedTo === transactionId };
      try {
        await linkInboxTransactionApi(entry.id, transactionId);
        return { entry, linked: true };
      } catch {
        // Сума чи рахунок не збіглися: чек уже в «Чеках», людина вирішить там.
        return { entry, linked: false };
      }
    },
    onSuccess: ({ entry, linked }) => {
      refresh();
      if (linked) {
        void afterReceipt(queryClient, [transactionId]);
        return void toast.success("Чек додано");
      }
      toast.error(entry.status === "linked" ? "Цей чек уже належить іншій операції" : "Чек не збігається з цією операцією. Він чекає в «Чеках»");
      navigate(`/inbox/${entry.id}`);
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const attach = (files: File[]) => {
    const receipt = files.find(isReceiptFile);
    const photos = files.filter((f) => !isReceiptFile(f));
    if (photos.length) addPhotos.mutate(photos);
    if (receipt) addReceipt.mutate(receipt);
  };

  const deletePhoto = useMutation({
    mutationFn: async (target: { photoId?: string; all?: boolean }) =>
      target.photoId && !target.all
        ? deleteTransactionPhotoApi(target.photoId)
        : deleteReceiptApi(transactionId),
    onSuccess: () => {
      toast.success("Фото видалено");
      setViewerIndex(null);
      queryClient.invalidateQueries({
        queryKey: ["transaction", transactionId],
      });
      queryClient.invalidateQueries({ queryKey: ["transactions"] });
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const hide = useMutation({
    mutationFn: (value: Surprise | null) => setSurpriseApi(transactionId, value?.people ?? [], value?.until ?? ""),
    onSuccess: (_, value) => {
      toast.success(value ? `Сюрприз до ${surpriseDay(value.until)}` : "Операцію видно всім");
      setHiding(false);
      refresh();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const unlinkReceipt = useMutation({
    mutationFn: (sourceId: string) =>
      unlinkReceiptSourceApi(transactionId, sourceId),
    onSuccess: () => {
      toast.success("Чек відкріплено й повернуто в «Чеки»");
      refresh();
    },
    onError: () => toast.error("Не вдалося відкріпити чек"),
  });

  if (isLoading) {
    return (
      <Page>
        <NavBar backLabel="Операції" onBack={back} />
        <ScreenState loading detail />
      </Page>
    );
  }
  if (isError || !tx) {
    return (
      <Page>
        <NavBar backLabel="Операції" onBack={back} />
        <ScreenState>Операцію не знайдено</ScreenState>
      </Page>
    );
  }

  const type = (tx.type || "").toLowerCase();
  const isTransfer = type.startsWith("transfer");
  const isDebt = DEBT.has(type);
  const isBank = !!tx.external_id;
  const account = accounts.find((a) => a.id === tx.account_id);
  const currency = account?.currency || tx.currency || baseCurrency;
  const money = (minor: number, cur = currency) =>
    formatMoney(minor, cur, language);

  const sign = isTransfer ? "" : INCOMING.has(type) ? "+" : "−";
  const tone = tx.is_forgiveness
    ? "muted"
    : type === "income"
      ? "income"
      : "default";
  const date = new Date(tx.date);
  const typeLabel = tx.is_forgiveness
    ? "Прощення боргу"
    : (TYPE_LABEL[type] ?? "Операція");

  // Кишенькові й інші гроші від дорослих дитина лише бачить.
  const byAdult = me?.role_id === "child" && !!tx.user_id && tx.user_id !== me.id;
  if (tx.surprise || byAdult) {
    return (
      <Page>
        <NavBar backLabel="Операції" onBack={back} />
        <Body>
          <DetailHero
            tile={isTransfer ? <Tile icon={<HiArrowsRightLeft size={24} />} tint="gray" size={48} /> : <Tile iconName={view.iconName} color={view.color} size={48} />}
            title={view.title}
            meta={`${typeLabel}, ${format(date, "d MMMM yyyy, HH:mm", { locale: uk })}`}
            amount={`${sign}${money(Math.abs(tx.amount))}`}
          />
          <Group>
            {byAdult && !tx.surprise && tx.note && <Row title="Нотатка" trailing={<Meta>{tx.note}</Meta>} />}
            {byAdult && <Row title="Від кого" trailing={<Meta>{family.find((u) => u.id === tx.user_id)?.name ?? "Дорослі"}</Meta>} />}
            {tx.surprise_until && <Row title="Відкриється" trailing={<Meta>{surpriseDay(tx.surprise_until)}</Meta>} />}
            <Row
              leading={account ? <AccountTile account={account} size={30} /> : undefined}
              title="Рахунок"
              trailing={<Meta>{account?.name ?? "Видалений рахунок"}</Meta>}
            />
          </Group>
        </Body>
      </Page>
    );
  }

  const surprise = surpriseOf(tx);
  const canHide = type === "expense" && !!me && (tx.user_id === me.id || account?.user_id === me.id);
  const toSurprise = canHide ? surprisePeople(family, me.id, account) : [];
  const surpriseFor = surprise?.people.map((who) => family.find((u) => u.id === who)?.name).filter(Boolean).join(", ");

  // Переказ: рахунок-партнер і сума на його боці
  const partner = isTransfer
    ? accounts.find((a) => a.id === tx.related_transaction?.account_id)
    : undefined;
  // Переказ є, а другої половини сервер не показує: власник закрив той рахунок.
  const noAccount = tx.transfer_related_id && !tx.related_transaction ? "Закритий рахунок" : "Видалений рахунок";
  const partnerAmount = Math.abs(tx.related_transaction?.amount ?? 0);
  const [fromAcc, toAcc] =
    type === "transfer_in" ? [partner, account] : [account, partner];
  const [fromAmount, toAmount] =
    type === "transfer_in"
      ? [partnerAmount, Math.abs(tx.amount)]
      : [Math.abs(tx.amount), partnerAmount];
  const multiCurrency =
    isTransfer && !!fromAcc && !!toAcc && fromAcc.currency !== toAcc.currency;

  const category = categories.find((c) => c.id === tx.category_id);
  // Категорію поставив сервер, і вона загальна: точну можна вибрати просто тут.
  const unsure = review.groups.find((g) => g.ids.includes(tx.id));
  const counterparty =
    tx.counterparty_id && tx.counterparty?.name ? tx.counterparty : null;
  const guessed = counterparties.find((c) => c.id === guessId);
  // Опис банку — не нотатка: коли сервер уміє своє поле, показуємо їх окремо.
  const ownNote = isBank && account?.is_synced && tx.user_note !== undefined;
  const bankDescription = isBank && tx.note && (ownNote || !counterparty) ? tx.note : "";
  const note = ownNote ? tx.user_note : bankDescription ? "" : tx.note;

  const photoUrls = tx.photos?.length
    ? tx.photos
        .map((p) => getUploadedFileUrl(p.path))
        .filter((u): u is string => !!u)
    : tx.receipt_img
      ? [getUploadedFileUrl(tx.receipt_img)].filter((u): u is string => !!u)
      : [];

  const items = (tx.items || []).filter((i) => i && (i.name || i.total_amount));
  const itemsTotal = items.reduce((sum, i) => sum + (i.total_amount || 0), 0);
  // Витрату без позицій можна розписати: чеком або руками.
  const canList = type === "expense" && !items.length && receiptSources.length === 0;
  const attaching = addPhotos.isPending || addReceipt.isPending;
  const receiptUrl = safeExternalUrl(
    receiptSources.find((s) => s.source_type === "url" && s.source_url)
      ?.source_url,
  );
  const receiptDiscount = receiptSources.find(
    (s) => (s.discount_total || 0) > 0,
  );
  const discountItemized = items.some((i) => i.name === "Знижка за чеком");
  const uncategorized = items.filter(
    (i) => i.receipt_source_id && !i.category_id && !isDiscountItem(i),
  ).length;

  const askDeletePhoto = (index: number) => {
    const photo = tx.photos?.[index];
    const actions: ConfirmAction[] = [
      {
        label: "Видалити це фото",
        destructive: true,
        onSelect: () => deletePhoto.mutate({ photoId: photo?.id }),
      },
    ];
    if (photoUrls.length > 1) {
      actions.push({
        label: "Видалити всі фото",
        destructive: true,
        onSelect: () => deletePhoto.mutate({ all: true }),
      });
    }
    setConfirm({ message: "Фото буде видалено з операції.", actions });
  };

  const investedRow = invested && (
    <Row
      to={`/investments/operations/${invested.operation_id}`}
      leading={<Tile icon={<HiOutlineBriefcase size={18} />} tint="gray" size={30} />}
      title="Інвестиції"
      subtitle={invested.title}
      chevron
    />
  );

  return (
    <Page>
      <NavBar
        backLabel="Операції"
        onBack={back}
        trailing={
          <MoreMenu
            label="Дії з операцією"
            disabled={remove.isPending}
            actions={[
              { label: "Змінити", icon: editIcon, onSelect: () => setEditing("all") },
              // Прощений борг повторно не «прощають».
              ...(tx.is_forgiveness ? [] : [{ label: "Повторити", icon: <HiOutlineArrowPath size={20} aria-hidden="true" />, onSelect: () => setRepeating(true) }]),
              ...(isDebt ? [] : [{ label: "Зберегти як шаблон", icon: <HiOutlineBookmark size={20} aria-hidden="true" />, onSelect: () => setSaving(true) }]),
              ...(toSurprise.length && !surprise ? [{ label: "Зробити сюрпризом", icon: <HiOutlineGift size={20} aria-hidden="true" />, onSelect: () => setHiding(true) }] : []),
              {
                label: "Видалити операцію",
                icon: deleteIcon,
                destructive: true,
                blocked: isBank ? "Її завантажив банк" : invested ? "Видаляється в «Інвестиціях»" : undefined,
                confirm: isTransfer ? "Переказ буде видалено з обох рахунків." : "Операцію буде видалено, баланс рахунку повернеться.",
                onSelect: () => remove.mutate(),
              },
            ]}
          />
        }
      />
      <Body>
        <DetailHero
          tile={
            <Tile
              logo={isTransfer || isDebt ? null : view.logoUrl}
              iconName={view.iconName}
              icon={isTransfer ? <HiArrowsRightLeft size={24} /> : undefined}
              color={isDebt ? undefined : view.color}
              tint="gray"
              size={48}
            />
          }
          title={view.title}
          meta={`${typeLabel}, ${format(date, "d MMMM yyyy, HH:mm", { locale: uk })}`}
          amount={`${sign}${money(Math.abs(tx.amount))}`}
          tone={tone}
        />

        {editing === false && hasUnsavedEdit(tx) && (
          <Group>
            <Row
              onClick={() => setEditing("all")}
              leading={<HiExclamationTriangle size={22} color="var(--m-accent)" />}
              title="Незбережені зміни"
              trailing={<span style={{ color: "var(--m-accent)", fontWeight: 600 }}>Продовжити</span>}
            />
          </Group>
        )}

        {surprise && (
          <Group>
            <Row
              onClick={toSurprise.length ? () => setHiding(true) : undefined}
              leading={<Tile iconName="HiGift" color="#ec4899" size={30} />}
              title={`Сюрприз до ${surpriseDay(surprise.until)}`}
              subtitle={surpriseFor ? `Лише суму бачить: ${surpriseFor}` : undefined}
              chevron={toSurprise.length > 0}
            />
          </Group>
        )}

        {multiCurrency && fromAcc && toAcc && (
          <>
            <Exchange>
              <div>
                <small>Списано</small>
                <strong>{money(fromAmount, fromAcc.currency)}</strong>
                <small>{fromAcc.name}</small>
              </div>
              <HiArrowsRightLeft size={18} color="var(--m-label-2)" />
              <div>
                <small>Зараховано</small>
                <strong>{money(toAmount, toAcc.currency)}</strong>
                <small>{toAcc.name}</small>
              </div>
            </Exchange>
            {fromAmount > 0 && toAmount > 0 && (
              <Rate>
                {rateText(
                  fromAmount,
                  fromAcc.currency,
                  toAmount,
                  toAcc.currency,
                )}
              </Rate>
            )}
          </>
        )}

        <Group>
          {!isTransfer && !isDebt && (
            <Row
              leading={
                <Tile
                  iconName={category?.icon}
                  color={category?.color}
                  size={30}
                />
              }
              title="Категорія"
              onClick={unsure ? () => setPickingCategory(true) : undefined}
              label={unsure ? "Вибрати точну категорію" : undefined}
              subtitle={unsure ? "Загальна. Виберіть точну" : undefined}
              chevron={!!unsure}
              trailing={
                <CategoryValue categories={categories} id={tx.category_id} empty="Без категорії" />
              }
            />
          )}
          {counterparty && (
            <Row
              leading={
                <Tile
                  logo={counterparty.logo}
                  iconName={counterparty.icon || "HiOutlineUser"}
                  size={30}
                />
              }
              title={isDebt ? "Хто" : type === "income" ? "Від кого" : "Де"}
              trailing={<Meta>{counterparty.name}</Meta>}
            />
          )}
          {!isStartupper && !counterparty && guessed && (
            <Row
              onClick={() => agree.mutate(guessed)}
              disabled={agree.isPending}
              leading={<Tile logo={guessed.logo} iconName={guessed.icon || "HiOutlineUser"} size={30} />}
              title={`Це «${guessed.name}»?`}
              subtitle="Схоже за назвою в банку"
              trailing={<span style={{ color: "var(--m-accent)", fontWeight: 600 }}>Так</span>}
            />
          )}
          {bankDescription && (
            <Row title="Опис банку" subtitle={bankDescription} />
          )}
          {isTransfer && invested ? (
            <>
              <Row
                leading={account ? <AccountTile account={account} size={30} /> : undefined}
                title={type === "transfer_in" ? "Куди" : "Звідки"}
                trailing={<Meta>{account?.name ?? "Видалений рахунок"}</Meta>}
              />
              {investedRow}
            </>
          ) : isTransfer ? (
            <>
              <Row
                leading={
                  fromAcc ? (
                    <AccountTile account={fromAcc} size={30} />
                  ) : undefined
                }
                title="Звідки"
                trailing={<Meta>{fromAcc?.name ?? noAccount}</Meta>}
              />
              <Row
                leading={
                  toAcc ? <AccountTile account={toAcc} size={30} /> : undefined
                }
                title="Куди"
                trailing={<Meta>{toAcc?.name ?? noAccount}</Meta>}
              />
            </>
          ) : (
            <>
              <Row
                leading={
                  account ? (
                    <AccountTile account={account} size={30} />
                  ) : undefined
                }
                title="Рахунок"
                trailing={<Meta>{account?.name ?? "Видалений рахунок"}</Meta>}
              />
              {investedRow}
            </>
          )}
          {!!tx.tags?.length && (
            <Row
              title="Теги"
              trailing={
                <Chips>
                  {tx.tags.map((t) => (
                    <TagChip key={t.id} $color={t.color || "#6366f1"}>
                      {t.name}
                    </TagChip>
                  ))}
                </Chips>
              }
            />
          )}
          {tx.asset && (
            <Row
              title="Актив"
              trailing={
                <Meta>
                  {tx.asset.name}
                  {tx.mileage
                    ? ` · ${tx.mileage.toLocaleString("uk-UA")} км`
                    : ""}
                  {tx.is_service && " · планове ТО"}
                  {!!tx.liters && ` · ${tx.liters.toLocaleString("uk-UA")} л${tx.full_tank ? ", повний бак" : ""}`}
                </Meta>
              }
            />
          )}
          {tx.user && (
            <Row
              leading={
                avatarOf(tx.user.avatar_url, tx.user.role_id) ? (
                  <AvatarBadge aria-hidden="true">
                    <AvatarFace person={tx.user} />
                  </AvatarBadge>
                ) : (
                  <Tile icon={<HiOutlineUser size={18} />} size={30} />
                )
              }
              title="Додав"
              trailing={<Meta>{tx.user.name}</Meta>}
            />
          )}
          {!!tx.edits && (
            <Row
              onClick={() => setHistory(true)}
              leading={<Tile icon={<HiOutlineClock size={18} />} tint="gray" size={30} />}
              title="Історія змін"
              trailing={<Meta>{tx.edits}</Meta>}
              chevron
            />
          )}
        </Group>

        {note && (
          <Section caption="Нотатка">
            <Note>{note}</Note>
          </Section>
        )}

        {(photoUrls.length === 0 || canList) && (
          <Group>
            {photoUrls.length === 0 && (
              <Row
                onClick={attaching ? undefined : () => photoInput.current?.click()}
                leading={<HiOutlineCamera size={22} color="var(--m-accent)" />}
                title={attaching ? "Завантаження…" : canList ? "Додати чек" : "Додати фото чека"}
                subtitle={canList ? "Фото, XML або PDF (АТБ, A-Check)" : undefined}
              />
            )}
            {canList && (
              <Row
                onClick={() => setEditing("items")}
                leading={<HiOutlineListBullet size={22} color="var(--m-accent)" />}
                title="Вписати, що купили"
                subtitle="Назви й ціни вручну"
              />
            )}
          </Group>
        )}
        {photoUrls.length > 0 && (
          <Section caption={`Фото · ${photoUrls.length}`}>
            <Photos>
              {photoUrls.map((url, index) => (
                <PhotoThumb
                  key={url}
                  type="button"
                  aria-label={`Фото ${index + 1}`}
                  onClick={() => setViewerIndex(index)}
                >
                  <img src={url} alt="" width={88} height={88} loading="lazy" />
                </PhotoThumb>
              ))}
              <AddPhoto
                type="button"
                aria-label="Додати фото"
                disabled={addPhotos.isPending}
                onClick={() => photoInput.current?.click()}
              >
                <HiPlus size={26} />
              </AddPhoto>
            </Photos>
          </Section>
        )}
        <input
          ref={photoInput}
          type="file"
          accept={canList ? ".xml,.pdf,image/*" : "image/*"}
          multiple
          hidden
          onChange={(e) => {
            const files = Array.from(e.target.files || []);
            e.target.value = "";
            if (files.length) attach(files);
          }}
        />

        {receiptSources.length > 0 && type === "expense" && <AssetOffers transactionId={transactionId} />}
        {receiptSources.length > 0 && type === "expense" && <BookOffers transactionId={transactionId} />}

        {items.length > 0 && (
          <Section caption={`Товари · ${items.length}`}>
            <Group>
              {items.map((item, index) => {
                const discount = isDiscountItem(item) || item.total_amount < 0;
                const itemCategory = item.category_id
                  ? categoryLabel(categories, item.category_id)
                  : undefined;
                return (
                  <Row
                    key={item.id || index}
                    onClick={discount || type !== "expense" ? undefined : () => setEditing(items.slice(0, index).filter((i) => !isDiscountItem(i) && i.total_amount >= 0).length)}
                    chevron={!discount && type === "expense"}
                    title={item.name}
                    subtitle={
                      [
                        itemCategory,
                        lineText({ ...item, price: item.price_per_unit, total: item.total_amount }, currency, language),
                      ]
                        .filter(Boolean)
                        .join(" · ") || undefined
                    }
                    trailing={
                      <Amount $tone={discount ? "income" : "default"}>
                        {item.total_amount < 0 ? "−" : ""}
                        {money(Math.abs(item.total_amount))}
                      </Amount>
                    }
                  />
                );
              })}
              <Row
                title="Разом"
                trailing={<Amount>{money(itemsTotal)}</Amount>}
              />
            </Group>
          </Section>
        )}

        {(receiptUrl ||
          (receiptDiscount && !discountItemized) ||
          uncategorized > 0 ||
          receiptSources.length > 0) && (
          <Section caption="Чек">
            <Group>
              {receiptUrl && (
                <Row
                  onClick={() => window.open(receiptUrl, "_blank", "noopener")}
                  leading={
                    <HiOutlineArrowTopRightOnSquare
                      size={20}
                      color="var(--m-accent)"
                    />
                  }
                  title="Електронний чек"
                  subtitle={receiptUrl}
                />
              )}
              {receiptDiscount && !discountItemized && (
                <Row
                  title="Знижка в чеку"
                  subtitle="Вже врахована в цінах"
                  trailing={
                    <Meta>
                      −
                      {money(
                        receiptDiscount.discount_total || 0,
                        receiptDiscount.currency || currency,
                      )}
                    </Meta>
                  }
                />
              )}
              {uncategorized > 0 && (
                <Row
                  leading={<HiExclamationTriangle size={20} color="var(--m-warn)" />}
                  title={`${uncategorized} ${plural(uncategorized, "позиція", "позиції", "позицій")} з чека без категорії`}
                />
              )}
              {receiptSources.length > 0 && (
                <Row
                  onClick={() =>
                    setConfirm({
                      message:
                        "Чек відкріпиться від операції й повернеться в «Чеки».",
                      actions: [
                        {
                          label: "Відкріпити чек",
                          destructive: true,
                          onSelect: () =>
                            unlinkReceipt.mutate(receiptSources[0].id),
                        },
                      ],
                    })
                  }
                  title="Відкріпити чек"
                />
              )}
            </Group>
          </Section>
        )}

      </Body>

      {viewerIndex !== null && (
        <PhotoViewer
          urls={photoUrls}
          startIndex={viewerIndex}
          onClose={() => setViewerIndex(null)}
          onDelete={askDeletePhoto}
        />
      )}
      {unsure && (
        <CategoryPicker
          open={pickingCategory}
          onOpenChange={setPickingCategory}
          categories={categories.filter((c) => c.type === unsure.type)}
          value={unsure.category_id}
          onSelect={(id) => {
            const picked = categories.find((c) => c.id === id);
            const same = unsure.ids.length;
            if (picked) review.answer([unsure], id, same > 1 ? `${picked.name}: ${same} ${plural(same, "операція", "операції", "операцій")} (${unsure.name})` : `Категорія: ${picked.name}`);
          }}
          frequent={review.suggestions[unsure.type]}
        />
      )}

      <ConfirmSheet
        open={!!confirm}
        onOpenChange={(open) => !open && setConfirm(null)}
        message={confirm?.message ?? ""}
        actions={confirm?.actions ?? []}
      />
      {/* Товар — це його номер, і перший має номер 0. */}
      {editing !== false && (
        <AddSheet
          open
          startWithItems={editing === "items"}
          startItem={typeof editing === "number" ? editing : undefined}
          onOpenChange={(open) => !open && setEditing(false)}
          onUpload={() => undefined}
          transaction={tx}
        />
      )}
      {repeating && (
        <AddSheet
          open
          onOpenChange={(open) => !open && setRepeating(false)}
          onUpload={() => undefined}
          editKey={`repeat-${tx.id}`}
          prefill={initialForRepeat(tx, (accountId) => !!accounts.find((a) => a.id === accountId)?.is_synced)}
          title="Повторити"
        />
      )}
      {history && <HistorySheet transaction={tx} onClose={() => setHistory(false)} />}
      {hiding && <SurpriseSheet people={toSurprise} value={surprise} busy={hide.isPending} onClose={() => setHiding(false)} onSave={(value) => hide.mutate(value)} />}
      {saving && <TemplateSheet initial={templateFromTransaction(tx, view.title)} onClose={() => setSaving(false)} />}
    </Page>
  );
}
