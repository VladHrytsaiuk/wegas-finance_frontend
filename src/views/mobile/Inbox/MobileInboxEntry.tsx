import { useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { uk } from "date-fns/locale";
import toast from "react-hot-toast";
import axios from "axios";
import styled from "styled-components";
import {
  HiOutlineArrowTopRightOnSquare,
  HiOutlineCamera,
  HiOutlineReceiptPercent,
} from "react-icons/hi2";

import {
  deleteInboxItemApi,
  getInboxApi,
  getInboxAccountCandidatesApi,
  getInboxEntryApi,
  getInboxTransactionCandidatesApi,
  linkInboxTransactionApi,
  PENDING_INBOX_STATUSES,
  selectInboxAccountApi,
} from "../../../services/apiInbox";
import { getCategoriesApi } from "../../../services/apiCategories";
import { useHasTrash } from "../../../hooks/useHasTrash";
import { getAccountsApi } from "../../../services/apiAccounts";
import { getTransactionsApi, unlinkReceiptSourceApi } from "../../../services/apiTransactions";
import type { Transaction } from "../../../types";
import { useIsMobile } from "../../../hooks/useIsMobile";
import { AccountTile } from "../../../mobile/accountTile";
import { useSettings } from "../../../context/SettingsContext";
import { useBanks } from "../../../hooks/useBanks";
import { findBank } from "../../../mobile/bankLogo";
import { formatMoney, getUploadedFileUrl } from "../../../utils/helpers";
import { safeExternalUrl } from "../../../utils/safeUrl";
import { lineText } from "../../../mobile/lineText";
import { categoryLabel } from "../../../mobile/categoryLabel";
import { Section, Group, Row, Amount, Meta } from "../../../mobile/ui/Group";
import { NamedAccountValue } from "../../../mobile/ui/PickedValue";
import { ScreenState } from "../../../mobile/ui/Loader";
import { MoreMenu } from "../../../mobile/ui/MoreMenu";
import { NavBar, NavButton } from "../../../mobile/ui/NavBar";
import {
  ConfirmSheet,
  type ConfirmAction,
} from "../../../mobile/ui/ConfirmSheet";
import { PhotoViewer } from "../../../mobile/ui/PhotoViewer";
import { SearchField } from "../../../mobile/ui/SearchField";
import { PrimaryButton } from "../../../mobile/ui/Sheet";
import { Tile } from "../../../mobile/ui/Tile";
import { afterReceipt } from "./afterReceipt";
import { AccountPeek } from "./AccountPeek";
import { ReceiptCompare } from "./ReceiptCompare";
import { apart, maskDigits } from "./receiptMatch";
import { AddSheet } from "../AddSheet/AddSheet";
import { initialFromReceipt } from "./receiptPrefill";
import { INBOX_STATUS, isAutoNote, receiptTitle } from "./inboxLabels";
import { Page, Body, DetailHero, Note, StatusBadge } from "../../../mobile/ui/Page";
import { Empty } from "../../../mobile/ui/Empty";

// Розбір чека: підтвердити рахунок, зв'язати з операцією або створити її з чека.
// Усе, що вміла стара сторінка InboxEntryPage, — у порядку, в якому це роблять.

const ORIGIN_LABELS: Record<string, string> = {
  // Сервер ставить telegram_* і чекам, які завантажили в застосунку, тож про
  // Telegram тут не стверджуємо.
  telegram_xml: "XML-файл",
  telegram_url: "Посилання",
  telegram_pdf: "PDF-файл",
  telegram_photo: "Фото",
  manual_photo: "Фото",
};

const SOURCE_LABEL: Record<string, string> = {
  xml: "XML чек",
  url: "Чек за посиланням",
  pdf: "PDF чек",
  photo: "Фото чека",
};

const HeroNotes = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
`;

// Фото видно одразу: з нього й читають суму та дату.
const PhotoButton = styled.button`
  position: relative;
  width: 100%;
  max-height: 280px;
  padding: 0;
  border: none;
  border-radius: var(--m-radius-card);
  overflow: hidden;
  background: var(--m-surface);
  cursor: zoom-in;

  img {
    display: block;
    width: 100%;
  }
`;

const PhotoCount = styled.span`
  position: absolute;
  right: 10px;
  bottom: 10px;
  padding: 4px 10px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  color: #fff;
  background: rgba(0, 0, 0, 0.6);
`;

/** Яку з операцій зараз порівнюємо. */
const Mark = styled.span<{ $on: boolean }>`
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  box-sizing: border-box;
  border: ${(p) => (p.$on ? "6px solid var(--m-accent)" : "1.5px solid var(--m-label-2)")};
  border-radius: 50%;
`;

const LinkButton = styled.button`
  align-self: flex-start;
  min-height: 44px;
  margin: -20px 0;
  padding: 0;
  border: none;
  background: none;
  font: inherit;
  font-size: 15px;
  color: var(--m-accent);
  cursor: pointer;
`;

const Hint = styled.p`
  margin: -18px 0 0;
  font-size: 14px;
  line-height: 1.4;
  color: var(--m-label-2);
`;

const errorMessage = (error: unknown, fallback: string) =>
  (axios.isAxiosError(error) && error.response?.data?.error) || fallback;

/** Кожен чек — окремий екран: вибране в попередньому не переходить у наступний. */
export default function MobileInboxEntry() {
  const { inboxId = "" } = useParams();
  return <Entry key={inboxId} inboxId={inboxId} />;
}

function Entry({ inboxId }: { inboxId: string }) {
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { language } = useSettings();
  const banks = useBanks();

  const [showLowConfidence, setShowLowConfidence] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualSearch, setManualSearch] = useState("");
  const [viewerOpen, setViewerOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  /** Операція, яку порівнюють; спершу — найімовірніша. */
  const [chosen, setChosen] = useState<string | null>(null);
  const [peek, setPeek] = useState<string | null>(null);
  const compare = useRef<HTMLDivElement>(null);
  const [confirm, setConfirm] = useState<null | {
    message: string;
    actions: ConfirmAction[];
  }>(null);

  const {
    data: entry,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["inbox", inboxId],
    queryFn: () => getInboxEntryApi(inboxId),
    enabled: !!inboxId,
  });
  const { data: categories = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: getCategoriesApi,
  });
  const { data: accountCandidates = [] } = useQuery({
    queryKey: ["inbox", inboxId, "account-candidates"],
    queryFn: () => getInboxAccountCandidatesApi(inboxId),
    enabled:
      !!entry?.receipt_source?.payment_mask && !entry.selected_account_id,
  });
  const { data: txCandidates = [], isSuccess: candidatesReady } = useQuery({
    queryKey: ["inbox", inboxId, "transaction-candidates"],
    queryFn: () => getInboxTransactionCandidatesApi(inboxId),
    enabled: entry?.total != null && entry.status !== "linked",
  });
  const { data: accounts = [] } = useQuery({ queryKey: ["accounts"], queryFn: getAccountsApi });
  const hasTrash = useHasTrash();
  const { data: queue } = useQuery({
    queryKey: ["inbox", "mobile-pending"],
    queryFn: () => getInboxApi({ status: [...PENDING_INBOX_STATUSES], limit: 100 }),
  });
  const { data: manualResults } = useQuery({
    queryKey: ["inbox", inboxId, "manual-transactions", manualSearch],
    queryFn: () =>
      getTransactionsApi({
        account_id: entry?.selected_account_id ?? "",
        min_amount: entry?.total ?? undefined,
        max_amount: entry?.total ?? undefined,
        search: manualSearch,
        limit: 10,
      }) as Promise<{ data: Transaction[] }>,
    enabled: manualOpen && entry?.total != null,
  });

  const refreshInbox = () => {
    for (const key of [
      ["inbox"],
      ["inbox", "pending-count"],
      ["transactions"],
      ["transactions-infinite"],
      // Товари чека ділять суму між категоріями.
      ["stats"],
    ]) {
      queryClient.invalidateQueries({ queryKey: key });
    }
  };

  const selectAccount = useMutation({
    mutationFn: (accountId: string) =>
      selectInboxAccountApi(inboxId, accountId),
    onSuccess: (updated) => {
      queryClient.setQueryData(["inbox", inboxId], updated);
      setPeek(null);
      setChosen(null);
      refreshInbox();
      toast.success(updated.status === "linked" ? "Знайшли операцію й звʼязали" : "Рахунок запамʼятали");
      if (updated.matched_transaction_id) void afterReceipt(queryClient, [updated.matched_transaction_id]);
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Не вдалося зберегти рахунок")),
  });

  const link = useMutation({
    mutationFn: (transactionId: string) =>
      linkInboxTransactionApi(inboxId, transactionId),
    onSuccess: (updated, transactionId) => {
      queryClient.setQueryData(["inbox", inboxId], updated);
      queryClient.invalidateQueries({
        queryKey: ["transaction", transactionId],
      });
      refreshInbox();
      toast.success("Чек зв'язано з операцією");
      void afterReceipt(queryClient, [transactionId]);
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Не вдалося зв'язати чек з операцією")),
  });

  const unlink = useMutation({
    mutationFn: (transactionId: string) => unlinkReceiptSourceApi(transactionId, entry!.receipt_source.id),
    onSuccess: (_, transactionId) => {
      queryClient.invalidateQueries({ queryKey: ["transaction", transactionId] });
      refreshInbox();
      toast.success("Чек відкріплено");
    },
    onError: (error) => toast.error(errorMessage(error, "Не вдалося відкріпити чек")),
  });

  const remove = useMutation({
    mutationFn: () => deleteInboxItemApi(inboxId),
    onSuccess: () => {
      refreshInbox();
      toast.success("Чек видалено");
      navigate("/transactions?filter=inbox", { replace: true });
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Не вдалося видалити чек")),
  });

  const photoUrls = useMemo(() => {
    const source = entry?.receipt_source;
    if (!source) return [];
    let paths = source.file_path ? [source.file_path] : [];
    try {
      const extra = source.file_paths ? JSON.parse(source.file_paths) : [];
      if (Array.isArray(extra)) paths = [...paths, ...extra];
    } catch {
      // Старий чек без списку фото.
    }
    return [...new Set(paths.filter(Boolean))]
      .map((path) => getUploadedFileUrl(path))
      .filter((url): url is string => !!url);
  }, [entry?.receipt_source]);

  const back = () =>
    window.history.length > 1
      ? navigate(-1)
      : navigate("/transactions?filter=inbox");

  if (isLoading) {
    return (
      <Page>
        <NavBar backLabel="Чеки" onBack={back} />
        <ScreenState loading detail />
      </Page>
    );
  }
  if (isError || !entry) {
    return (
      <Page>
        <NavBar backLabel="Чеки" onBack={back} />
        <ScreenState>Не вдалося відкрити чек</ScreenState>
      </Page>
    );
  }

  const source = entry.receipt_source;
  const currency = entry.currency || source?.currency || "UAH";
  const money = (minor: number) => formatMoney(minor, currency, language);
  const title = receiptTitle(entry);
  const total = entry.total ?? source?.total ?? null;
  const occurredAt = entry.occurred_at ?? source?.receipt_date ?? null;
  const items = source?.items ?? [];
  const linked = entry.status === "linked";
  const recommended = accountCandidates.find((c) => c.recommended);
  const visibleCandidates = txCandidates.filter(
    (c) => showLowConfidence || c.confidence !== "low",
  );
  const lowCount = txCandidates.filter((c) => c.confidence === "low").length;
  const digits = maskDigits(source?.payment_mask);
  const compared = linked ? null : (chosen ?? visibleCandidates[0]?.transaction_id ?? null);
  // Далі за чергою, а після останнього — знову з початку: пропущений чек не губиться.
  const pending = queue?.data ?? [];
  const place = pending.findIndex((e) => e.id === inboxId);
  const others = pending.filter((e) => e.id !== inboxId);
  const next = pending.slice(place + 1).concat(pending.slice(0, Math.max(0, place)))[0];
  const goNext = () => {
    if (!next) return;
    document.getElementById("main")?.scrollTo(0, 0);
    navigate(`/inbox/${next.id}`, { replace: true });
  };
  const sourceUrl = safeExternalUrl(source?.source_url);
  const showNote =
    !!entry.note?.trim() &&
    !isAutoNote(entry.note) &&
    entry.note.trim().toLowerCase() !== title.trim().toLowerCase();
  const choose = (transactionId: string) => {
    setChosen(transactionId);
    // На телефоні порівняння лишилось вище за список.
    requestAnimationFrame(() => compare.current?.scrollIntoView({ block: "nearest" }));
  };

  const accountName = (c: { bank_name: string; account_name: string }) => {
    const bank = c.bank_name === "other" ? "" : (findBank(banks, c.bank_name)?.name ?? c.bank_name);
    return bank && c.account_name !== bank ? `${bank} · ${c.account_name}` : bank || c.account_name;
  };

  return (
    <Page>
      <NavBar
        backLabel="Чеки"
        onBack={back}
        trailing={
          !linked && (
            <>
            {isMobile && next && <NavButton type="button" onClick={goNext}>Наступний</NavButton>}
            <MoreMenu
              label="Дії з чеком"
              disabled={remove.isPending}
              actions={[
                {
                  label: "Видалити чек",
                  destructive: true,
                  confirm: hasTrash ? "Видалити чек? 30 днів його можна буде повернути з кошика в налаштуваннях." : "Видалити чек назавжди?",
                  onSelect: () => remove.mutate(),
                },
              ]}
            />
            </>
          )
        }
      />
      <Body>
        <DetailHero
          tile={
            <Tile
              tint="gray"
              size={48}
              icon={
                entry.source_type === "photo" ? (
                  <HiOutlineCamera size={24} />
                ) : (
                  <HiOutlineReceiptPercent size={24} />
                )
              }
            />
          }
          title={title}
          meta={[
            SOURCE_LABEL[entry.source_type] ?? entry.source_type,
            occurredAt
              ? format(new Date(occurredAt), "d MMMM yyyy, HH:mm", { locale: uk })
              : null,
          ]
            .filter(Boolean)
            .join(", ")}
          amount={total != null ? money(total) : undefined}
          note={
            <HeroNotes>
              {total == null && <span>Сума ще не вказана</span>}
              {(linked || entry.status === "unlinked") && (
                <StatusBadge $tone={linked ? "accent" : "muted"}>{INBOX_STATUS[entry.status]}</StatusBadge>
              )}
            </HeroNotes>
          }
        />

        {linked && next && (
          <PrimaryButton type="button" onClick={goNext}>
            Наступний чек, ще {others.length}
          </PrimaryButton>
        )}
        {linked && entry.matched_transaction_id && (
          <Group>
            <Row
              to={`/transactions/${entry.matched_transaction_id}`}
              title="Відкрити операцію"
              chevron
            />
            <Row
              title="Відкріпити чек"
              disabled={unlink.isPending}
              onClick={() =>
                setConfirm({
                  message: "Відкріпити чек від операції? Товари з нього зникнуть з операції, а сам чек повернеться в «Чеки».",
                  actions: [{ label: "Відкріпити", destructive: true, onSelect: () => unlink.mutate(entry.matched_transaction_id!) }],
                })
              }
            />
          </Group>
        )}

        {photoUrls.length > 0 && (
          <PhotoButton
            type="button"
            aria-label={photoUrls.length > 1 ? `Фото чека · ${photoUrls.length}` : "Фото чека"}
            onClick={() => setViewerOpen(true)}
          >
            <img src={photoUrls[0]} alt="" />
            {photoUrls.length > 1 && <PhotoCount>1 з {photoUrls.length}</PhotoCount>}
          </PhotoButton>
        )}

        {/* 1. Чек поруч із найімовірнішою операцією */}
        {compared && (
          <div ref={compare}>
            <ReceiptCompare
              key={compared}
              entry={entry}
              transactionId={compared}
              language={language}
              busy={link.isPending}
              onLink={() => link.mutate(compared)}
            />
          </div>
        )}
        {!linked && visibleCandidates.length > 1 && (
          <Section caption={`Схожі операції: ${visibleCandidates.length}`}>
            <Group>
              {visibleCandidates.map((c) => (
                <Row
                  key={c.transaction_id}
                  onClick={() => choose(c.transaction_id)}
                  current={c.transaction_id === compared}
                  leading={<Mark $on={c.transaction_id === compared} />}
                  title={c.counterparty_name || c.note || (c.is_synced ? "Банківська операція" : "Операція")}
                  subtitle={[format(new Date(c.date), "d MMM, HH:mm", { locale: uk }), occurredAt ? apart(c.date, occurredAt) : ""].filter(Boolean).join(", ")}
                  wrapSubtitle
                  trailing={<Amount>{formatMoney(c.amount, c.currency || currency, language)}</Amount>}
                />
              ))}
            </Group>
          </Section>
        )}
        {!linked && !showLowConfidence && lowCount > 0 && (
          <LinkButton type="button" onClick={() => setShowLowConfidence(true)}>
            Показати менш імовірні ({lowCount})
          </LinkButton>
        )}

        {/* 2. Або створити операцію з чека */}
        {!linked && !compared && (
          <>
            {total != null && txCandidates.length === 0 && candidatesReady && (
              <Note>Схожої оплати немає</Note>
            )}
            <PrimaryButton type="button" onClick={() => setCreating(true)}>
              Створити операцію з чека
            </PrimaryButton>
            {total == null && <Hint>Введіть суму з фото й оберіть категорію.</Hint>}
          </>
        )}
        {compared && (
          <Section caption="Якщо це інша оплата">
            <Group>
              <Row onClick={() => setCreating(true)} title="Створити операцію з чека" chevron />
            </Group>
          </Section>
        )}

        {/* 3. Рахунок: потрібен, лише поки операції ще немає */}
        {!linked && !entry.selected_account_id && accountCandidates.length > 0 && (
          <Section caption="Оплата ще прийде з банку?">
            <Group>
              {accountCandidates.map((c) => {
                const account = accounts.find((a) => a.id === c.account_id);
                return (
                  <Row
                    key={c.account_id}
                    onClick={() => setPeek(c.account_id)}
                    leading={account && <AccountTile account={account} />}
                    title={accountName(c)}
                    subtitle={
                      c.recommended
                        ? `•••• ${c.matched_card_number}, як на чеку`
                        : `•••• ${c.matched_card_number}, схожі цифри`
                    }
                    wrapSubtitle
                    chevron
                  />
                );
              })}
            </Group>
          </Section>
        )}

        {/* 4. Зв'язати з наявною операцією вручну */}
        {!linked && total != null && (
          <Section caption="Зв'язати вручну">
            {!manualOpen ? (
              <Group>
                <Row
                  onClick={() => setManualOpen(true)}
                  title="Знайти операцію"
                  subtitle={`Із сумою ${money(total)}`}
                  chevron
                />
              </Group>
            ) : (
              <>
                <SearchField
                  value={manualSearch}
                  onChange={setManualSearch}
                  placeholder="Магазин або нотатка"
                  label="Пошук операції для чека"
                />
                <Group>
                  {(manualResults?.data ?? []).slice(0, 5).map((tx) => {
                    const label =
                      tx.counterparty?.name ||
                      tx.note ||
                      categoryLabel(categories, tx.category_id) ||
                      "Операція";
                    return (
                      <Row
                        key={tx.id}
                        onClick={() => choose(tx.id)}
                        title={label}
                        subtitle={format(
                          new Date(tx.date),
                          "d MMM yyyy, HH:mm",
                          { locale: uk },
                        )}
                        trailing={
                          <Amount>
                            {formatMoney(
                              tx.amount,
                              tx.currency || currency,
                              language,
                            )}
                          </Amount>
                        }
                        chevron
                      />
                    );
                  })}
                  {!manualResults?.data?.length && (
                    <Row title="Операцій з такою сумою немає" />
                  )}
                </Group>
              </>
            )}
          </Section>
        )}

        <Group>
          <Row
            title="Магазин"
            trailing={
              <Meta>{source?.counterparty?.name || "Немає в довіднику"}</Meta>
            }
          />
          {source?.category?.name && <Row title="Категорія" trailing={<Meta>{source.category.name}</Meta>} />}
          {entry.selected_account && (
            <Row
              title="Рахунок"
              trailing={<NamedAccountValue id={entry.selected_account.id} name={entry.selected_account.name} />}
            />
          )}
          {source?.payment_provider?.trim() && <Row title="Оплата" trailing={<Meta>{source.payment_provider.trim()}</Meta>} />}
          {digits.length === 4 && (
            <Row
  title="Картка"
              trailing={
                <Meta>•••• {digits}</Meta>
              }
            />
          )}
          {source?.receipt_number && (
            <Row
              title="Номер чека"
              trailing={<Meta>{source.receipt_number}</Meta>}
            />
          )}
          {source?.origin && ORIGIN_LABELS[source.origin] && (
            <Row title="Походження" trailing={<Meta>{ORIGIN_LABELS[source.origin]}</Meta>} />
          )}
          {sourceUrl && (
            <Row
              onClick={() => window.open(sourceUrl, "_blank", "noopener")}
              leading={
                <HiOutlineArrowTopRightOnSquare
                  size={20}
                  color="var(--m-accent)"
                />
              }
              title="Чек на сайті"
              subtitle={source?.source_url}
            />
          )}
        </Group>

        {showNote && <Note>{entry.note}</Note>}

        <Section caption={items.length ? `Товари · ${items.length}` : "Товари"}>
          {items.length === 0 ? (
            <Empty>
              Позиції ще не розпізнані — система не знайшла в чеку окремих
              товарів.
            </Empty>
          ) : null}
          <Group>
            {items.map((item) => {
              const itemCategory = item.category_id
                ? categoryLabel(categories, item.category_id)
                : undefined;
              return (
                <Row
                  key={item.id}
                  title={item.name}
                  subtitle={
                    [
                      itemCategory,
                      lineText({ ...item, price: item.price_per_unit, total: item.total_amount }, currency, language),
                    ]
                      .filter(Boolean)
                      .join(" · ") || undefined
                  }
                  trailing={<Amount>{money(item.total_amount)}</Amount>}
                />
              );
            })}
            {source?.subtotal != null && (
              <Row
                title="Проміжна сума"
                trailing={<Meta>{money(source.subtotal)}</Meta>}
              />
            )}
            {source?.discount_total != null && (
              <Row
                title="Знижка"
                trailing={
                  <Amount $tone="income">
                    −{money(Math.abs(source.discount_total))}
                  </Amount>
                }
              />
            )}
            <Row
              title="Разом"
              trailing={<Amount>{total != null ? money(total) : "—"}</Amount>}
            />
          </Group>
        </Section>

      </Body>

      {viewerOpen && (
        <PhotoViewer
          urls={photoUrls}
          startIndex={0}
          onClose={() => setViewerOpen(false)}
        />
      )}
      <AccountPeek
        account={accounts.find((a) => a.id === peek) ?? null}
        digits={digits}
        at={occurredAt}
        language={language}
        busy={selectAccount.isPending}
        onOpenChange={(open) => !open && setPeek(null)}
        onChoose={(id) => selectAccount.mutate(id)}
      />
      <ConfirmSheet
        open={!!confirm}
        onOpenChange={(open) => !open && setConfirm(null)}
        message={confirm?.message ?? ""}
        actions={confirm?.actions ?? []}
      />
      {creating && (
        <AddSheet
          open={creating}
          onOpenChange={(open) => !open && setCreating(false)}
          onUpload={() => undefined}
          title="Операція з чека"
          prefill={initialFromReceipt(entry, recommended?.account_id)}
          editKey={`receipt-${inboxId}`}
          receiptPhoto={photoUrls[0]}
          onCreated={async (transactionId) => {
            try {
              // Як на старій сторінці: товари вже в операції, а вибір категорій
              // з форми запам'ятовується для наступних чеків цього магазину.
              await linkInboxTransactionApi(inboxId, transactionId, {
                applyItems: false,
                learnFromTransaction: true,
              });
              queryClient.invalidateQueries({ queryKey: ["inbox", inboxId] });
              queryClient.invalidateQueries({
                queryKey: ["transaction", transactionId],
              });
              refreshInbox();
              toast.success("Операцію створено, чек прив'язано");
              void afterReceipt(queryClient, [transactionId]);
            } catch {
              toast.error(
                "Операцію створено, але чек не вдалося прив'язати — він лишився в «Чеках».",
              );
            }
          }}
        />
      )}
    </Page>
  );
}
