import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import axios from "axios";
import styled from "styled-components";

import type { CounterpartyBalance, Transaction } from "../../../types";
import {
  getCounterpartyApi,
  getCpCategoriesApi,
  updateCounterpartyApi,
} from "../../../services/apiCounterparties";
import { getAccountsApi } from "../../../services/apiAccounts";
import { getCategoriesApi } from "../../../services/apiCategories";
import {
  createTransactionApi,
  getTransactionsApi,
} from "../../../services/apiTransactions";
import { getUsersApi } from "../../../services/apiUsers";
import { useUserRole } from "../../../hooks/useUserRole";
import { useSettings } from "../../../context/SettingsContext";
import { formatMoney, sortTransactions } from "../../../utils/helpers";
import type { TransactionListItem } from "../../../hooks/Transactions/useTransactionItem";
import { CounterpartyTile } from "../../../mobile/counterpartyTile";
import { Section, Group, Row } from "../../../mobile/ui/Group";
import { ScreenState } from "../../../mobile/ui/Loader";
import { NavBar, NavButton } from "../../../mobile/ui/NavBar";
import { Segmented } from "../../../mobile/ui/Segmented";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { AccountValue } from "../../../mobile/ui/PickedValue";
import { TxRow } from "../../../mobile/ui/TxRow";
import { AddSheet } from "../AddSheet/AddSheet";
import { AccountPicker } from "../AddSheet/Pickers";
import { emptyInitial, type DebtType } from "../AddSheet/editState";
import { minorToInput } from "../AddSheet/items";
import { Empty } from "../../../mobile/ui/Empty";
import { ActionButton, Actions, Body, DetailHero, MoneyText, Note, Page } from "../../../mobile/ui/Page";
import { Chip, WrapRow } from "../../../mobile/ui/Chips";

// Людина в боргах: баланси по валютах з діями, списання, історія, редагування.
// Усе, що вміла стара сторінка DebtorDetails.

const BalanceCard = styled.section`
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px 16px 10px;
  border-radius: var(--m-radius-group);
  background: var(--m-surface);
`;

const BalanceLabel = styled.span`
  font-size: 15px;
  color: var(--m-label-2);
`;

const BalanceAmount = styled.p<{ $positive: boolean }>`
  margin: 2px 0 0;
  font-size: 36px;
  line-height: 1.1;
  font-weight: 650;
  letter-spacing: -0.03em;
  overflow-wrap: anywhere;
  color: ${(p) => (p.$positive ? "var(--m-accent)" : "var(--m-label)")};

  small {
    font-size: 0.6em;
    letter-spacing: -0.02em;
  }
`;

const TextAction = styled.button`
  align-self: flex-start;
  min-height: 44px;
  margin: -8px 0 0;
  padding: 0;
  border: none;
  background: none;
  font: inherit;
  font-size: 15px;
  color: var(--m-label-2);
  cursor: pointer;
`;

const NameInput = styled.input`
  flex: 1;
  width: 100%;
  min-width: 0;
  border: none;
  background: none;
  outline: none;
  font: inherit;
  font-size: 16px;
  color: var(--m-label);
`;

const EPS = 1;
type CpType = "person" | "shop" | "other";

const errorMessage = (error: unknown) =>
  (axios.isAxiosError(error) && error.response?.data?.error) ||
  "Не вдалося виконати дію";

const now = () => Date.now();

export default function MobileDebtor() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { language } = useSettings();
  const { user: me, isStartupper: isChild } = useUserRole();

  const [operation, setOperation] = useState<null | {
    type: DebtType;
    amount?: number;
    currency?: string;
  }>(null);
  const [forgive, setForgive] = useState<CounterpartyBalance | null>(null);
  const [forgiveAccount, setForgiveAccount] = useState("");
  const [accountPicker, setAccountPicker] = useState(false);
  const [editing, setEditing] = useState<null | {
    name: string;
    type: CpType;
    category_id?: string;
  }>(null);

  const {
    data: cp,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["counterparty", id],
    queryFn: () => getCounterpartyApi(id),
    enabled: !!id,
  });
  const { data: history = [] } = useQuery({
    queryKey: ["transactions", "counterparty", id],
    queryFn: async () => {
      const res = await getTransactionsApi({
        counterparty_id: [id],
        limit: 100,
      });
      return (Array.isArray(res) ? res : res.data || []) as Transaction[];
    },
    enabled: !!id,
  });
  const { data: accounts = [] } = useQuery({
    queryKey: ["accounts"],
    queryFn: getAccountsApi,
  });
  const { data: categories = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: getCategoriesApi,
  });
  const { data: users = [] } = useQuery({
    queryKey: ["users"],
    queryFn: getUsersApi,
  });
  const { data: cpCategories = [] } = useQuery({
    queryKey: ["counterparty-categories"],
    queryFn: getCpCategoriesApi,
    staleTime: 5 * 60 * 1000,
  });

  // Борг рахується у валюті рахунку, тож і повертати, і списувати його треба
  // з рахунку в тій самій валюті.
  const openAccounts = accounts.filter((a) => !a.is_group && !a.is_archived && !a.closed);
  const accountIn = (currency: string) =>
    openAccounts.find((a) => a.currency === currency && !a.is_synced) ??
    openAccounts.find((a) => a.currency === currency);
  const forgiveAccountId =
    forgiveAccount || (forgive ? (accountIn(forgive.currency) ?? openAccounts[0])?.id ?? "" : "");

  const refresh = () => {
    for (const key of [
      "counterparty",
      "counterparties",
      "transactions",
      "transactions-infinite",
      "accounts",
      "stats",
    ]) {
      queryClient.invalidateQueries({ queryKey: [key] });
    }
  };

  const forgiveMutation = useMutation({
    mutationFn: (balance: CounterpartyBalance) =>
      createTransactionApi({
        account_id: forgiveAccountId,
        counterparty_id: id,
        amount: Math.abs(balance.balance),
        type: balance.balance > 0 ? "loan_repay" : "debt_repay",
        date: now(),
        note: "Списання боргу (Forgiveness)",
        // Прощення не рухає гроші на рахунку — лише обнуляє борг.
        is_forgiveness: true,
      }),
    onSuccess: () => {
      toast.success("Борг успішно списано");
      setForgive(null);
      refresh();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const updateMutation = useMutation({
    mutationFn: (data: { name: string; type: CpType; category_id?: string }) =>
      // Бекенд замінює контрагента цілком — іконку й логотип передаємо як є.
      updateCounterpartyApi({
        id,
        ...data,
        icon: cp?.icon ?? "",
        logo: cp?.logo ?? "",
      }),
    onSuccess: () => {
      toast.success("Збережено");
      setEditing(null);
      refresh();
    },
    onError: (error) => toast.error(errorMessage(error)),
  });

  const back = () =>
    window.history.length > 1 ? navigate(-1) : navigate("/debts");

  if (isLoading) {
    return (
      <Page>
        <NavBar backLabel="Борги" onBack={back} />
        <ScreenState loading detail />
      </Page>
    );
  }
  if (isError || !cp) {
    return (
      <Page>
        <NavBar backLabel="Борги" onBack={back} />
        <ScreenState>Не знайдено</ScreenState>
      </Page>
    );
  }

  const money = (minor: number, cur: string) =>
    formatMoney(minor, cur, language);
  const active = (cp.balances ?? []).filter((b) => Math.abs(b.balance) > EPS);
  const category = cpCategories.find((c) => c.id === cp.category_id);
  const forgiveAccountObj = accounts.find((a) => a.id === forgiveAccountId);
  const sortedHistory = sortTransactions(
    history as TransactionListItem[],
  ) as TransactionListItem[];

  const startOperation = (type: DebtType, balance?: CounterpartyBalance) =>
    setOperation({
      type,
      amount: balance ? Math.abs(balance.balance) : undefined,
      currency: balance?.currency,
    });

  return (
    <Page>
      <NavBar
        backLabel="Борги"
        onBack={back}
        trailing={
          !isChild && (
            <NavButton
              type="button"
              onClick={() =>
                setEditing({
                  name: cp.name,
                  type: (cp.type as CpType) || "person",
                  category_id: cp.category_id ?? undefined,
                })
              }
            >
              Змінити
            </NavButton>
          )
        }
      />
      <Body>
        <DetailHero
          tile={<CounterpartyTile cp={cp} category={category} size={48} />}
          title={cp.name}
          meta={active.length === 0 ? "Боргів немає" : category?.name}
        />

        {active.map((b) => {
          const positive = b.balance > 0;
          return (
            <BalanceCard key={b.currency}>
              <div>
                <BalanceLabel>{positive ? "Мені винні" : "Мій борг"}</BalanceLabel>
                <BalanceAmount $positive={positive}>
                  <MoneyText value={money(Math.abs(b.balance), b.currency)} />
                </BalanceAmount>
              </div>
              <Actions>
                <ActionButton
                  type="button"
                  $primary
                  onClick={() =>
                    startOperation(positive ? "loan_repay" : "debt_repay", b)
                  }
                >
                  {positive ? "Мені повернули" : "Повернути борг"}
                </ActionButton>
                <ActionButton
                  type="button"
                  onClick={() =>
                    startOperation(positive ? "loan_give" : "debt_take")
                  }
                >
                  {positive ? "Позичити ще" : "Взяти ще"}
                </ActionButton>
              </Actions>
              <TextAction
                type="button"
                onClick={() => {
                  setForgiveAccount("");
                  setForgive(b);
                }}
              >
                Списати борг
              </TextAction>
            </BalanceCard>
          );
        })}

        {/* Борги були й закриті. Гасик гасить лише погашене, над відкритим боргом не жартуємо. */}
        {active.length === 0 && history.some((tx) => tx.type === "loan_repay" || tx.type === "debt_repay") && (
          <Empty pose="borh" title="Погасили. Диму немає" />
        )}

        {active.length === 0 && (
          <Actions>
            <ActionButton
              type="button"
              $primary
              onClick={() => startOperation("loan_give")}
            >
              Позичити
            </ActionButton>
            <ActionButton
              type="button"
              onClick={() => startOperation("debt_take")}
            >
              Взяти в борг
            </ActionButton>
          </Actions>
        )}

        <Section
          caption={history.length ? `Історія · ${history.length}` : "Історія"}
        >
          {history.length ? (
            <Group>
              {sortedHistory.map((tx) => (
                <TxRow
                  key={tx.id}
                  transaction={tx}
                  categories={categories}
                  accounts={accounts}
                  showDay
                />
              ))}
            </Group>
          ) : (
            <Empty>Операцій з цією людиною ще немає.</Empty>
          )}
        </Section>
      </Body>

      {operation && (
        <AddSheet
          open
          onOpenChange={(open) => !open && setOperation(null)}
          onUpload={() => undefined}
          title={cp.name}
          preferCurrency={operation.currency}
          prefill={{
            ...emptyInitial(),
            kind: "debt",
            debtType: operation.type,
            counterpartyId: id,
            amount: operation.amount ? minorToInput(operation.amount) : "",
            // Як на старій сторінці: повернення всього боргу підписується.
            note:
              operation.amount && operation.currency
                ? "Погашення боргу"
                : "",
          }}
        />
      )}

      <Sheet
        open={!!forgive}
        onOpenChange={(open) => !open && setForgive(null)}
        title="Списати борг"
        footer={
          <PrimaryButton
            type="button"
            disabled={!forgiveAccountId || forgiveMutation.isPending}
            onClick={() => forgive && forgiveMutation.mutate(forgive)}
          >
            {forgiveMutation.isPending ? "Списуємо…" : "Списати назавжди"}
          </PrimaryButton>
        }
      >
        {forgive && (
          <>
            <Note>
              {forgive.balance > 0
                ? `Борг ${money(Math.abs(forgive.balance), forgive.currency)}, який вам винні (${cp.name}), буде списано.`
                : `Ваш борг ${money(Math.abs(forgive.balance), forgive.currency)} перед «${cp.name}» буде списано.`}{" "}
              Гроші на рахунках не зміняться.
            </Note>
            <Section caption="На якому рахунку лишити запис">
              <Group>
                <Row
                  onClick={() => setAccountPicker(true)}
                  title="Рахунок"
                  trailing={<AccountValue account={forgiveAccountObj} />}
                  chevron
                />
              </Group>
            </Section>
          </>
        )}
        <AccountPicker
          open={accountPicker}
          onOpenChange={setAccountPicker}
          title="Рахунок"
          accounts={openAccounts.filter((a) => !forgive || !accountIn(forgive.currency) || a.currency === forgive.currency)}
          users={users}
          currentUserId={me?.id}
          value={forgiveAccountId}
          onSelect={setForgiveAccount}
          language={language}
        />
      </Sheet>

      <Sheet
        open={!!editing}
        onOpenChange={(open) => !open && setEditing(null)}
        title="Контрагент"
        footer={
          <PrimaryButton
            type="button"
            disabled={!editing?.name.trim() || updateMutation.isPending}
            onClick={() =>
              editing &&
              updateMutation.mutate({ ...editing, name: editing.name.trim() })
            }
          >
            {updateMutation.isPending ? "Збереження…" : "Зберегти"}
          </PrimaryButton>
        }
      >
        {editing && (
          <>
            <Group>
              <Row
                title={
                  <NameInput
                    type="text"
                    aria-label="Імʼя"
                    value={editing.name}
                    onChange={(e) =>
                      setEditing({ ...editing, name: e.target.value })
                    }
                  />
                }
              />
            </Group>
            <Segmented
              label="Тип"
              value={editing.type}
              onChange={(type) =>
                setEditing({ ...editing, type, category_id: undefined })
              }
              options={[
                { value: "person", label: "Людина" },
                { value: "shop", label: "Магазин" },
                { value: "other", label: "Інше" },
              ]}
            />
            {cpCategories.some((c) => c.type === editing.type) && (
              <Section caption="Категорія">
                <WrapRow role="group" aria-label="Категорія контрагента">
                  {cpCategories
                    .filter((c) => c.type === editing.type)
                    .sort((a, b) => a.name.localeCompare(b.name))
                    .map((c) => (
                      <Chip
                        key={c.id}
                        type="button"
                        $active={editing.category_id === c.id}
                        onClick={() =>
                          setEditing({
                            ...editing,
                            category_id:
                              editing.category_id === c.id ? undefined : c.id,
                          })
                        }
                      >
                        {c.name}
                      </Chip>
                    ))}
                </WrapRow>
              </Section>
            )}
            <Group>
              <Row
                onClick={() => navigate("/settings/counterparties")}
                title="Іконка, колір і логотип"
                subtitle="У розділі «Контрагенти»"
                chevron
              />
            </Group>
          </>
        )}
      </Sheet>
    </Page>
  );
}
