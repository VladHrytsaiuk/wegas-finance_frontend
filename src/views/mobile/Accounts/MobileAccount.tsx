import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { format } from "date-fns";
import toast from "react-hot-toast";
import styled from "styled-components";

import { useAccountDetails } from "../../../hooks/Accounts/useAccountDetails";
import { useExchangeRates } from "../../../hooks/useExchangeRates";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { useSettings } from "../../../context/SettingsContext";
import { useSync } from "../../../context/SyncContext";
import type { TransactionListItem } from "../../../hooks/Transactions/useTransactionItem";
import { archiveAccountApi, getAccountCreditApi, getAccountsApi } from "../../../services/apiAccounts";
import { monobankApi } from "../../../services/apiMonobank";
import { formatMoney } from "../../../utils/helpers";
import { balanceText, useAmountsHidden } from "../../../utils/privacy";
import { useBanks } from "../../../hooks/useBanks";
import { findBank } from "../../../mobile/bankLogo";
import { AccountTile } from "../../../mobile/accountTile";
import { Footnote } from "../../../mobile/ui/Field";
import { Amount, Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { ScreenState } from "../../../mobile/ui/Loader";
import { MoreMenu } from "../../../mobile/ui/MoreMenu";
import { archiveIcon, deleteIcon, downloadIcon, editIcon } from "../../../mobile/ui/menuIcons";
import { NavBar } from "../../../mobile/ui/NavBar";
import { TxRow } from "../../../mobile/ui/TxRow";
import { AddSheet } from "../AddSheet/AddSheet";
import { emptyInitial, type Kind } from "../AddSheet/editState";
import { ImportSheet } from "../Import/ImportSheet";
import { dayText } from "../Loans/loans";
import { ACCESS_NOTE } from "./access";
import { AccountSheet } from "./AccountSheet";
import { ActionButton, Actions, Body, DetailHero, Page, ProgressBar } from "../../../mobile/ui/Page";
import { Empty } from "../../../mobile/ui/Empty";

// Рахунок: сума, швидкі дії (дохід / витрата / переказ), місяць, ціль чи сховище,
// останні операції, експорт, видалення.

const GoalLine = styled.span`
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 4px;
`;

const Due = styled.span<{ $late: boolean }>`
  color: ${(p) => (p.$late ? "var(--m-danger)" : "inherit")};
`;

const TYPE_LABEL: Record<string, string> = {
  card: "Картка",
  cash: "Готівка",
  piggy_bank: "Накопичення",
  savings: "Накопичення",
  crypto: "Крипта",
};

export default function MobileAccount() {
  const navigate = useNavigate();
  const { currency, language } = useSettings();
  const { convert } = useExchangeRates();
  const { statusData, startPolling, stopPolling } = useSync();
  const details = useAccountDetails();
  const banks = useBanks();
  const { account, accountId, linkedGoal, users, categories, recentTransactions, monthlyStats, isLoading, deleteAccount, isDeleting } = details;
  const { data: accounts = [] } = useQuery({ queryKey: ["accounts"], queryFn: getAccountsApi });
  const [editing, setEditing] = useState(false);
  const [operation, setOperation] = useState<Kind | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [importing, setImporting] = useState(false);
  useAmountsHidden();
  usePageTitle(account?.name ?? "Рахунок");
  const queryClient = useQueryClient();
  const archive = useMutation({
    mutationFn: (archived: boolean) => archiveAccountApi(accountId!, archived),
    onSuccess: async (saved) => {
      await Promise.all(["account", "accounts", "stats"].map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
      toast.success(saved.is_archived ? "Рахунок в архіві" : "Рахунок повернуто");
    },
    onError: () => toast.error("Не вдалося змінити рахунок. Спробуйте ще раз"),
  });

  const isCredit = account?.type === "card" && !account.closed && !!(account as { credit_limit?: number }).credit_limit;
  const { data: credit } = useQuery({ queryKey: ["account", accountId, "credit"], queryFn: () => getAccountCreditApi(accountId!), enabled: isCredit });

  if (isLoading || !account) {
    return (
      <Page>
        <NavBar backLabel="Рахунки" onBack={() => navigate("/accounts")} />
        <ScreenState detail loading={isLoading}>Рахунок не знайдено</ScreenState>
      </Page>
    );
  }

  const money = (minor: number) => formatMoney(minor, account.currency, language, false);
  const cents = (minor: number) => formatMoney(minor, account.currency, language);
  const locked = !!account.is_synced;
  const owner = users.find((u) => u.id === account.user_id)?.name;
  const base = account.currency !== currency ? convert(account.balance, account.currency, currency) : undefined;
  const lastDigits = account.card_number ? `•••• ${account.card_number.slice(-4)}` : "";
  const extraCards = Array.from(new Set(account.card_numbers ?? [])).filter((m) => m && m !== account.card_number);
  const recent = recentTransactions.slice(0, 5);
  const hasMore = recentTransactions.length > 5;
  const bankLabel = account.bank_name === "other" ? "" : (findBank(banks, account.bank_name)?.name ?? account.bank_name);
  const meta = [TYPE_LABEL[account.type] ?? "Рахунок", bankLabel, lastDigits, owner, account.visibility && !account.closed && ACCESS_NOTE[account.visibility], account.is_archived && "в архіві"].filter(Boolean).join(" · ");
  const pct = linkedGoal && linkedGoal.target_amount > 0 ? Math.min(100, (linkedGoal.current_amount / linkedGoal.target_amount) * 100) : 0;
  const isSyncingNow = syncing || statusData.is_running;
  // Виписку читаємо від будь-якого банку: колонки незнайомої покаже сама людина.
  const isImportable = account.type === "card" && !locked;

  const sync = async () => {
    if (isSyncingNow) return;
    setSyncing(true);
    try {
      startPolling();
      await monobankApi.forceSync(account.id);
    } catch (err) {
      stopPolling();
      toast.error((axios.isAxiosError(err) && err.response?.data?.error) || "Не вдалося синхронізувати");
    } finally {
      setSyncing(false);
    }
  };

  const hero = (
    <DetailHero
      tile={<AccountTile account={account} size={48} />}
      title={account.name}
      meta={meta}
      amount={formatMoney(account.balance, account.currency, language)}
      balance
      note={base !== undefined ? `≈ ${balanceText(formatMoney(base, currency, language, false))}` : undefined}
    />
  );

  if (account.closed)
    return (
      <Page>
        <NavBar backLabel="Рахунки" onBack={() => navigate("/accounts")} />
        <Body>
          {hero}
          <Empty>{owner ? `${owner}: показано лише суму. Операцій цього рахунку ви не бачите.` : "Операцій цього рахунку ви не бачите."}</Empty>
        </Body>
      </Page>
    );

  return (
    <Page>
      <NavBar
        backLabel="Рахунки"
        onBack={() => navigate("/accounts")}
        trailing={
          <MoreMenu
            label="Дії з рахунком"
            disabled={isDeleting || archive.isPending}
            actions={[
              { label: "Змінити", icon: editIcon, onSelect: () => setEditing(true) },
              {
                label: "Завантажити виписку",
                icon: downloadIcon,
                onSelect: () =>
                  navigate("/settings/export", {
                    state: {
                      export: { initialAccountIds: [account.id] },
                      back: { backLabel: "Рахунок", backTo: `/accounts/${account.id}` },
                    },
                  }),
              },
              account.is_archived
                ? { label: "Повернути з архіву", icon: archiveIcon, onSelect: () => archive.mutate(false) }
                : {
                    label: "В архів",
                    icon: archiveIcon,
                    confirm: `Прибрати «${account.name}» в архів? Рахунок зникне зі списків${account.balance ? `, а його гроші (${balanceText(formatMoney(account.balance, account.currency, language))}) — із загальної суми` : ""}. Операції й статистика залишаться, повернути можна будь-коли.`,
                    onSelect: () => archive.mutate(true),
                  },
              {
                label: "Видалити рахунок",
                icon: deleteIcon,
                destructive: true,
                confirm: `Видалити рахунок «${account.name}»?`,
                onSelect: () => deleteAccount(account.id),
              },
            ]}
          />
        }
      />
      <Body>
        {hero}

        {account.is_archived ? (
          <Actions>
            <ActionButton $primary disabled={archive.isPending} onClick={() => archive.mutate(false)}>
              Повернути з архіву
            </ActionButton>
          </Actions>
        ) : locked ? (
          <div>
            <Actions>
              <ActionButton $primary disabled={isSyncingNow} onClick={() => void sync()}>
                {isSyncingNow ? "Синхронізуємо…" : "Синхронізувати зараз"}
              </ActionButton>
            </Actions>
            <Footnote>Операції на цей рахунок додає банк, тому вручну їх створювати не потрібно.</Footnote>
          </div>
        ) : (
          <Actions>
            <ActionButton onClick={() => setOperation("expense")}>Витрата</ActionButton>
            <ActionButton onClick={() => setOperation("income")}>Дохід</ActionButton>
            <ActionButton onClick={() => setOperation("transfer")}>Переказ</ActionButton>
          </Actions>
        )}

        {isCredit && credit && (
          <Section caption="Кредитна картка">
            <Group>
              {credit.to_pay > 0 && (
                <Row title="Внести без відсотків" subtitle={<Due $late={credit.due < format(new Date(), "yyyy-MM-dd")}>{`до ${dayText(credit.due)} включно`}</Due>} trailing={<Amount>{cents(credit.to_pay)}</Amount>} />
              )}
              <Row title="Борг" trailing={<Amount>{cents(credit.debt)}</Amount>} />
              <Row title="Доступно" subtitle={`Ліміт ${money(credit.limit)}`} trailing={<Amount>{cents(credit.available)}</Amount>} />
            </Group>
          </Section>
        )}

        <Section caption="Цей місяць">
          <Group>
            <Row
              to={`/transactions?filter=income&period=month&account=${accountId}`}
              title="Доходи"
              trailing={<Amount $tone={monthlyStats.income ? "income" : undefined}>{monthlyStats.income ? "+" : ""}{money(monthlyStats.income)}</Amount>}
              chevron
            />
            <Row
              to={`/transactions?filter=expense&period=month&account=${accountId}`}
              title="Витрати"
              trailing={<Amount>{monthlyStats.expense ? "−" : ""}{money(monthlyStats.expense)}</Amount>}
              chevron
            />
          </Group>
        </Section>

        <Group>
          <Row title="Оборот за весь час" trailing={<Meta>{money(monthlyStats.turnover)}</Meta>} />
          {isImportable && !account.is_archived && <Row onClick={() => setImporting(true)} title="Імпорт виписки" chevron />}
        </Group>

        {linkedGoal && (
          <Section caption="Прив'язана ціль">
            <Group>
              <Row
                to={`/goals/${linkedGoal.id}`}
                title={linkedGoal.name}
                subtitle={
                  <GoalLine>
                    <ProgressBar pct={pct} color={linkedGoal.color || undefined} />
                    {balanceText(formatMoney(linkedGoal.current_amount, linkedGoal.currency, language, false))} з{" "}
                    {balanceText(formatMoney(linkedGoal.target_amount, linkedGoal.currency, language, false))} · {Math.round(pct)}%
                  </GoalLine>
                }
                chevron
              />
            </Group>
          </Section>
        )}
        {!linkedGoal && (account.type === "piggy_bank" || (account.type as string) === "savings") && account.storage_type && (
          <Section caption="Тип сховища">
            <Group>
              <Row title={account.storage_type.name} />
            </Group>
          </Section>
        )}

        {account.type === "card" && extraCards.length > 0 && (
          <Section caption="Додаткові номери картки">
            <Group>
              {extraCards.map((mask) => (
                <Row key={mask} title={`•••• ${mask}`} />
              ))}
            </Group>
          </Section>
        )}

        <Section caption={recentTransactions.length ? "Останні операції" : "Операції"}>
          {recent.length > 0 ? (
            <Group>
              {recent.map((tx: TransactionListItem) => (
                <TxRow
                  key={tx.id}
                  transaction={tx as unknown as TransactionListItem}
                  categories={categories}
                  accounts={accounts}
                  showDay
                  hideAccount
                />
              ))}
              {hasMore && <Row to={`/transactions?account=${accountId}`} title="Усі операції рахунку" chevron />}
            </Group>
          ) : (
            <Empty>На цьому рахунку ще немає операцій.</Empty>
          )}
        </Section>


      </Body>

      {editing && <AccountSheet open={editing} onOpenChange={(open) => !open && setEditing(false)} account={account} />}
      {operation && (
        <AddSheet
          open
          onOpenChange={(open) => !open && setOperation(null)}
          onUpload={() => undefined}
          prefill={{ ...emptyInitial(), kind: operation, accountId: account.id }}
        />
      )}
      {importing && <ImportSheet open={importing} onOpenChange={(open) => !open && setImporting(false)} account={account as unknown as import("../../../services/apiAccounts").Account} />}
    </Page>
  );
}
