import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { HiPlus } from "react-icons/hi2";
import styled from "styled-components";

import type { Counterparty } from "../../../types";
import {
  getCounterpartiesApi,
  getCpCategoriesApi,
} from "../../../services/apiCounterparties";
import { useSettings } from "../../../context/SettingsContext";
import { formatMoney } from "../../../utils/helpers";
import { CounterpartyTile } from "../../../mobile/counterpartyTile";
import { Section, Group, Row, Amount, Meta } from "../../../mobile/ui/Group";
import { NavBar, NavButton } from "../../../mobile/ui/NavBar";
import { LargeTitle } from "../../../mobile/ui/Screen";
import { SearchField } from "../../../mobile/ui/SearchField";
import { Segmented } from "../../../mobile/ui/Segmented";
import { AddSheet } from "../AddSheet/AddSheet";
import { emptyInitial } from "../AddSheet/editState";
import {
  debtCurrencies,
  groupDebts,
  negativeBalances,
  positiveBalances,
  type DebtGroup,
} from "./debts";
import { useUrlState } from "../../../mobile/useUrlState";
import { Page, Body, SortPick } from "../../../mobile/ui/Page";
import { ScreenState } from "../../../mobile/ui/Loader";
import { Empty, NothingFound } from "../../../mobile/ui/Empty";
import { Chip, ChipRow } from "../../../mobile/ui/Chips";

// Борги: хто винен мені, кому винен я, закриті. Усе, що вміла стара сторінка
// боргів, крім перемикача «сітка/таблиця» — це вигляд для ПК.

type Filter = "all" | DebtGroup;
const FILTERS: readonly Filter[] = ["all", "debtor", "creditor", "settled"];

const Summary = styled.dl`
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding: 16px;
  border-radius: var(--m-radius-group);
  background: var(--m-surface);

  & > div {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
  }

  dt {
    font-size: 15px;
    color: var(--m-label-2);
  }

  & > div:last-child {
    padding-top: 10px;
    border-top: 1px solid var(--m-separator);
  }
`;

const SumLines = styled.dd<{ $tone?: "income" }>`
  margin: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  font-size: 18px;
  line-height: 1.35;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: ${(p) => (p.$tone === "income" ? "var(--m-accent)" : "inherit")};
`;

const Lines = styled.span`
  display: flex;
  flex-direction: column;
  align-items: flex-end;
`;

export default function MobileDebts() {
  const navigate = useNavigate();
  const { language } = useSettings();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useUrlState<Filter>("filter", "all", FILTERS);
  const [currency, setCurrency] = useUrlState<string>("currency", "");
  const [desc, setDesc] = useState(false);
  const [adding, setAdding] = useState(false);

  const { data: counterparties = [], isLoading } = useQuery({
    queryKey: ["counterparties"],
    queryFn: getCounterpartiesApi,
  });
  const { data: cpCategories = [] } = useQuery({
    queryKey: ["counterparty-categories"],
    queryFn: getCpCategoriesApi,
    staleTime: 5 * 60 * 1000,
  });

  const currencies = useMemo(
    () => debtCurrencies(counterparties),
    [counterparties],
  );
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return counterparties
      .filter((cp) => !q || cp.name.toLowerCase().includes(q))
      .sort((a, b) => (desc ? -1 : 1) * a.name.localeCompare(b.name));
  }, [counterparties, query, desc]);
  const groups = useMemo(
    () => groupDebts(visible, currency || undefined),
    [visible, currency],
  );
  // Підсумки — по всіх людях з урахуванням валюти, як на старій сторінці.
  const totals = useMemo(
    () => groupDebts(counterparties, currency || undefined),
    [counterparties, currency],
  );

  const money = (minor: number, cur: string) =>
    formatMoney(minor, cur, language);
  // Копійки в підсумку показуємо, лише коли вони є.
  const whole = (minor: number, cur: string) =>
    formatMoney(minor, cur, language, minor % 100 !== 0);
  // Кожна валюта — окремим рядком: суми різних валют не змішуємо.
  const sumLines = (record: Record<string, number>, signed = false) => {
    const entries = Object.entries(record).filter(([, value]) => value !== 0);
    if (!entries.length) return <span>{whole(0, currency || "UAH")}</span>;
    return entries.map(([cur, value]) => (
      <span key={cur}>
        {signed ? (value > 0 ? "+" : "−") : ""}
        {whole(Math.abs(value), cur)}
      </span>
    ));
  };
  const categoryOf = (cp: Counterparty) =>
    cpCategories.find((c) => c.id === cp.category_id);
  const onlyCurrency = (list: Counterparty["balances"]) =>
    list.filter((b) => !currency || b.currency === currency);

  const row = (cp: Counterparty, group: DebtGroup) => {
    const balances =
      group === "debtor"
        ? onlyCurrency(positiveBalances(cp))
        : group === "creditor"
          ? onlyCurrency(negativeBalances(cp))
          : [];
    return (
      <Row
        key={`${group}-${cp.id}`}
        to={`/debts/${cp.id}`}
        leading={
          <CounterpartyTile cp={cp} category={categoryOf(cp)} size={36} />
        }
        title={cp.name}
        trailing={
          balances.length ? (
            <Lines>
              {balances.map((b) => (
                <Amount
                  key={b.currency}
                  $tone={group === "debtor" ? "income" : "default"}
                >
                  {money(Math.abs(b.balance), b.currency)}
                </Amount>
              ))}
            </Lines>
          ) : (
            <Meta>Розрахувались</Meta>
          )
        }
        chevron
      />
    );
  };

  const sections: { key: DebtGroup; caption: string; list: Counterparty[] }[] =
    [
      { key: "debtor", caption: "Мені винні", list: groups.debtors },
      { key: "creditor", caption: "Мої борги", list: groups.creditors },
      { key: "settled", caption: "Закриті", list: groups.settled },
    ];
  const shown = sections.filter(
    (s) => (filter === "all" || filter === s.key) && s.list.length,
  );
  const hasAny =
    totals.debtors.length + totals.creditors.length + totals.settled.length > 0;

  return (
    <Page>
      <NavBar
        backLabel="Ще"
        onBack={() => navigate("/more")}
        trailing={
          <NavButton
            type="button"
            aria-label="Новий борг"
            onClick={() => setAdding(true)}
          >
            <HiPlus size={24} />
          </NavButton>
        }
      />
      <Body>
        <LargeTitle title="Борги" />

        {hasAny && (
          <Summary>
            <div>
              <dt>Мені винні</dt>
              <SumLines $tone="income">{sumLines(totals.owedToMe)}</SumLines>
            </div>
            <div>
              <dt>Мої борги</dt>
              <SumLines>{sumLines(totals.iOwe)}</SumLines>
            </div>
            <div>
              <dt>Баланс</dt>
              <SumLines>{sumLines(totals.net, true)}</SumLines>
            </div>
          </Summary>
        )}

        {hasAny && (
          <>
            <SearchField
              value={query}
              onChange={setQuery}
              label="Пошук людини"
            />
            <Segmented
              label="Показати"
              value={filter}
              onChange={setFilter}
              options={[
                { value: "all", label: "Усі" },
                { value: "debtor", label: "Мені винні" },
                { value: "creditor", label: "Мої борги" },
                { value: "settled", label: "Закриті" },
              ]}
            />
            {currencies.length > 1 && (
              <ChipRow role="group" aria-label="Валюта">
                <Chip
                  type="button"
                  $active={!currency}
                  onClick={() => setCurrency("")}
                >
                  Усі валюти
                </Chip>
                {currencies.map((cur) => (
                  <Chip
                    key={cur}
                    type="button"
                    $active={currency === cur}
                    onClick={() => setCurrency(cur)}
                  >
                    {cur}
                  </Chip>
                ))}
              </ChipRow>
            )}
          </>
        )}

        {shown.map((section, index) => (
          <Section
            key={section.key}
            caption={`${section.caption} · ${section.list.length}`}
            action={
              index === 0 ? (
                <SortPick onClick={() => setDesc((d) => !d)} label={desc ? "Я–А" : "А–Я"} />
              ) : undefined
            }
          >
            <Group>{section.list.map((cp) => row(cp, section.key))}</Group>
          </Section>
        ))}

{isLoading && <ScreenState loading>Завантаження…</ScreenState>}
        {!isLoading && !hasAny && (
          <Empty pose="borhiv-nema" title="Боргів немає" action={{ label: "Записати борг", onClick: () => setAdding(true) }}>
            Тут буде видно, кому ви позичили й у кого взяли.
          </Empty>
        )}
        {!isLoading && hasAny && shown.length === 0 && (
          <NothingFound title="Нікого не знайдено" />
        )}
      </Body>

      {adding && (
        <AddSheet
          open={adding}
          onOpenChange={(open) => !open && setAdding(false)}
          onUpload={() => undefined}
          title="Новий борг"
          prefill={{ ...emptyInitial(), kind: "debt", debtType: "loan_give" }}
        />
      )}
    </Page>
  );
}
