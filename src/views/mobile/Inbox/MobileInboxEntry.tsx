import { useMemo, useState } from "react";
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
  getInboxAccountCandidatesApi,
  getInboxEntryApi,
  getInboxTransactionCandidatesApi,
  linkInboxTransactionApi,
  selectInboxAccountApi,
} from "../../../services/apiInbox";
import { getCategoriesApi } from "../../../services/apiCategories";
import { getTransactionsApi } from "../../../services/apiTransactions";
import type { Transaction } from "../../../types";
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
import { NavBar } from "../../../mobile/ui/NavBar";
import {
  ConfirmSheet,
  type ConfirmAction,
} from "../../../mobile/ui/ConfirmSheet";
import { PhotoViewer } from "../../../mobile/ui/PhotoViewer";
import { SearchField } from "../../../mobile/ui/SearchField";
import { PrimaryButton } from "../../../mobile/ui/Sheet";
import { Tile } from "../../../mobile/ui/Tile";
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

const CONFIDENCE: Record<string, string> = {
  high: "висока впевненість",
  medium: "середня впевненість",
  low: "низька впевненість",
};

const SmallButton = styled.button`
  flex-shrink: 0;
  min-height: 40px;
  padding: 0 14px;
  border: none;
  border-radius: 10px;
  font: inherit;
  font-size: 15px;
  font-weight: 600;
  color: var(--m-on-accent);
  background: var(--m-accent);
  cursor: pointer;

  &:disabled {
    opacity: 0.5;
  }
`;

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

export default function MobileInboxEntry() {
  const { inboxId = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { language } = useSettings();
  const banks = useBanks();

  const [showLowConfidence, setShowLowConfidence] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualSearch, setManualSearch] = useState("");
  const [viewerOpen, setViewerOpen] = useState(false);
  const [creating, setCreating] = useState(false);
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
  const { data: txCandidates = [] } = useQuery({
    queryKey: ["inbox", inboxId, "transaction-candidates"],
    queryFn: () => getInboxTransactionCandidatesApi(inboxId),
    enabled: entry?.total != null && entry.status !== "linked",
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
      refreshInbox();
      toast.success("Рахунок підтверджено");
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Не вдалося підтвердити рахунок")),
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
    },
    onError: (error) =>
      toast.error(errorMessage(error, "Не вдалося зв'язати чек з операцією")),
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
  const partialAccounts = accountCandidates.filter((c) => !c.recommended);
  const visibleCandidates = txCandidates.filter(
    (c) => showLowConfidence || c.confidence !== "low",
  );
  const lowCount = txCandidates.filter((c) => c.confidence === "low").length;
  const maskDigits = (source?.payment_mask ?? "").replace(/\D/g, "").slice(-4);
  const sourceUrl = safeExternalUrl(source?.source_url);
  const showNote =
    !!entry.note?.trim() &&
    !isAutoNote(entry.note) &&
    entry.note.trim().toLowerCase() !== title.trim().toLowerCase();
  const statusTone = linked
    ? "accent"
    : entry.status === "needs_account" || entry.status === "needs_review"
      ? "warning"
      : "muted";

  const confirmLink = (transactionId: string, label: string) =>
    setConfirm({
      message: `Зв'язати чек з операцією «${label}»? Товари з чека перейдуть в операцію.`,
      actions: [
        { label: "Зв'язати чек", onSelect: () => link.mutate(transactionId) },
      ],
    });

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
            <MoreMenu
              label="Дії з чеком"
              disabled={remove.isPending}
              actions={[
                {
                  label: "Видалити чек",
                  destructive: true,
                  confirm: "Чек буде видалено з «Чеків». Цю дію не можна скасувати.",
                  onSelect: () => remove.mutate(),
                },
              ]}
            />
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
              <StatusBadge $tone={statusTone}>
                {INBOX_STATUS[entry.status] ?? entry.status}
              </StatusBadge>
            </HeroNotes>
          }
        />

        {linked && entry.matched_transaction_id && (
          <Group>
            <Row
              to={`/transactions/${entry.matched_transaction_id}`}
              title="Відкрити операцію"
              chevron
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

        {/* 1. Рахунок оплати за маскою картки */}
        {!entry.selected_account_id &&
          (recommended || partialAccounts.length > 0) && (
            <Section caption="Рахунок оплати">
              <Group>
                {recommended && (
                  <Row
                    title={accountName(recommended)}
                    subtitle={`•••• ${recommended.matched_card_number} · точний збіг картки й валюти`}
                    trailing={
                      <SmallButton
                        type="button"
                        disabled={selectAccount.isPending}
                        onClick={() =>
                          selectAccount.mutate(recommended.account_id)
                        }
                      >
                        Підтвердити
                      </SmallButton>
                    }
                  />
                )}
                {partialAccounts.map((c) => (
                  <Row
                    key={c.account_id}
                    title={accountName(c)}
                    subtitle={`•••• ${c.matched_card_number} · збіг ${c.matched_digits} цифр`}
                    trailing={
                      <SmallButton
                        type="button"
                        disabled={selectAccount.isPending}
                        onClick={() => selectAccount.mutate(c.account_id)}
                      >
                        Обрати
                      </SmallButton>
                    }
                  />
                ))}
              </Group>
            </Section>
          )}
        {!entry.selected_account_id &&
          partialAccounts.length > 0 &&
          !recommended && (
            <Hint>
              Збіг неповний, тому підтвердьте потрібний рахунок вручну.
            </Hint>
          )}

        {/* 2. Операція, з якою зв'язати */}
        {!linked && txCandidates.length > 0 && (
          <Section caption="Можливі операції">
            <Group>
              {visibleCandidates.slice(0, 3).map((c) => {
                const minutes = occurredAt
                  ? Math.round(Math.abs(c.date - occurredAt) / 60000)
                  : null;
                const label =
                  c.counterparty_name || c.note || (c.is_synced ? "Банківська операція" : "Операція");
                return (
                  <Row
                    key={c.transaction_id}
                    onClick={() => confirmLink(c.transaction_id, label)}
                    title={label}
                    subtitle={[
                      format(new Date(c.date), "d MMM, HH:mm", { locale: uk }),
                      CONFIDENCE[c.confidence],
                      minutes != null ? `${minutes} хв від чека` : null,
                      c.matched_by.length
                        ? `збіг: ${c.matched_by.join(", ")}`
                        : null,
                      c.is_synced ? "з банку" : "вручну",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    wrapSubtitle
                    trailing={
                      <Amount>
                        {formatMoney(
                          c.amount,
                          c.currency || currency,
                          language,
                        )}
                      </Amount>
                    }
                    chevron
                  />
                );
              })}
            </Group>
          </Section>
        )}
        {!linked && !showLowConfidence && lowCount > 0 && (
          <LinkButton type="button" onClick={() => setShowLowConfidence(true)}>
            Показати менш імовірні ({lowCount})
          </LinkButton>
        )}

        {/* 3. Або створити операцію з чека */}
        {!linked && (
          <>
            <PrimaryButton type="button" onClick={() => setCreating(true)}>
              Створити операцію з чека
            </PrimaryButton>
            <Hint>
              {entry.selected_account
                ? `Рахунок: ${entry.selected_account.name}. Усі дані чека вже заповнені.`
                : total == null
                  ? "Введіть суму з фото й оберіть категорію."
                  : "Дані чека вже заповнені, лишиться перевірити рахунок і категорію."}
            </Hint>
          </>
        )}

        {/* 4. Зв'язати з наявною операцією вручну */}
        {!linked && total != null && (
          <Section caption="Зв'язати вручну">
            {!manualOpen ? (
              <Group>
                <Row
                  onClick={() => setManualOpen(true)}
                  title="Знайти операцію"
                  subtitle={
                    entry.selected_account_id
                      ? `На обраному рахунку з сумою ${money(total)}`
                      : `Серед усіх операцій з сумою ${money(total)}`
                  }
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
                        onClick={() => confirmLink(tx.id, label)}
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
          {maskDigits.length === 4 && (
            <Row
              title="Картка (ЕПЗ)"
              trailing={
                <Meta>•••• {maskDigits}</Meta>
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
          prefill={initialFromReceipt(entry)}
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
