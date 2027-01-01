import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { uk } from "date-fns/locale";
import toast from "react-hot-toast";
import styled from "styled-components";

import { useSettings } from "../../../context/SettingsContext";
import { useBudgets, useCategories, usePastMonths } from "../../../hooks/Budgets/useBudgets";
import type { TransactionListItem } from "../../../hooks/Transactions/useTransactionItem";
import { useMoneyScope } from "../../../hooks/useMoneyScope";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { categoryLabel } from "../../../mobile/categoryLabel";
import { Amount, Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { ScreenState } from "../../../mobile/ui/Loader";
import { MoreMenu } from "../../../mobile/ui/MoreMenu";
import { deleteIcon, editIcon } from "../../../mobile/ui/menuIcons";
import { NavBar } from "../../../mobile/ui/NavBar";
import { Body, DetailHero, Page, ProgressBar } from "../../../mobile/ui/Page";
import { Tile } from "../../../mobile/ui/Tile";
import { TxRow } from "../../../mobile/ui/TxRow";
import { getAccountsApi } from "../../../services/apiAccounts";
import { deleteBudgetApi } from "../../../services/apiBudgets";
import { getTransactionsApi } from "../../../services/apiTransactions";
import { formatMoney } from "../../../utils/helpers";
import { BudgetSheet } from "./BudgetSheet";
import { budgetBranch, budgetLevel, budgetName, budgetPercent, daysLeft, LEVEL_COLOR } from "./budgets";

// Один ліміт: скільки лишилось, як було раніше і з чого склалась сума.

const Progress = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const Past = styled.span`
  display: block;
  padding-top: 6px;
`;

const MoreLabel = styled.span`
  color: var(--m-accent);
`;

const monthName = (date: number) => {
  const name = format(date, "LLLL", { locale: uk });
  return name.charAt(0).toUpperCase() + name.slice(1);
};

const SHOWN = 8;
const LIMIT = 100;

export default function MobileBudget() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { language } = useSettings();
  const { owner: scopeOwner } = useMoneyScope();
  const { budgets, isLoading, isMine } = useBudgets();
  const owner = isMine ? scopeOwner : undefined;
  const categories = useCategories();
  const budget = budgets.find((b) => b.id === id);
  usePageTitle(budget ? budgetName(categories, budget) : "Бюджети");
  const branch = budget ? budgetBranch(categories, budget.category_ids) : [];
  const { months } = usePastMonths(budget?.category_ids ?? [], budget?.currency ?? "", categories);
  const [editing, setEditing] = useState(false);
  const [showAll, setShowAll] = useState(false);

  const { data: accounts = [] } = useQuery({ queryKey: ["accounts"], queryFn: getAccountsApi });
  const { data: operations } = useQuery({
    queryKey: ["transactions", "budget", branch.join(","), budget?.from, owner ?? ""],
    queryFn: () =>
      getTransactionsApi({ type: "expense", category_id: branch, date_from: budget?.from, date_to: budget?.to, owner, limit: LIMIT }) as Promise<{
        data: TransactionListItem[] | null;
      }>,
    enabled: !!budget && categories.length > 0,
  });

  const remove = useMutation({
    mutationFn: () => deleteBudgetApi(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["stats", "budgets"] });
      toast.success("Ліміт прибрано");
      navigate("/budgets", { replace: true });
    },
    onError: () => toast.error("Не вдалося прибрати ліміт"),
  });

  const back = () => (window.history.length > 1 ? navigate(-1) : navigate("/budgets"));

  if (!budget) {
    return (
      <Page>
        <NavBar backLabel="Бюджети" onBack={back} />
        <ScreenState detail loading={isLoading}>Такого ліміту немає</ScreenState>
      </Page>
    );
  }

  const category = categories.find((c) => c.id === budget.category_id);
  const level = budgetLevel(budget);
  const left = budget.limit - budget.spent;
  const yearly = budget.period === "year";
  const days = daysLeft(budget.to);
  // До кінця року рахувати по днях незручно: кажемо, скільки можна на місяць.
  const perMonth = yearly && days > 45;
  const share = left / (perMonth ? days / 30.4 : days);
  const money = (minor: number) => formatMoney(minor, budget.currency, language, false);
  const rows = operations?.data ?? [];
  const shown = showAll ? rows : rows.slice(0, SHOWN);
  const several = budget.category_ids.length > 1;
  // Річний ліміт чи ліміт із перенесенням з окремим місяцем не порівняти.
  const comparable = !yearly && !budget.rollover;
  // Найдовша смужка — найбільший із місяців або сам ліміт.
  const scale = Math.max(comparable ? budget.amount : 1, ...months.map((m) => m.total));

  return (
    <Page>
      <NavBar
        backLabel="Бюджети"
        onBack={back}
        trailing={
          <MoreMenu
            label="Дії з лімітом"
            disabled={remove.isPending}
            actions={[
              { label: "Змінити", icon: editIcon, onSelect: () => setEditing(true) },
              {
                label: "Прибрати ліміт",
                icon: deleteIcon,
                destructive: true,
                confirm: "Прибрати ліміт? Операції залишаться без змін.",
                onSelect: () => remove.mutate(),
              },
            ]}
          />
        }
      />
      <Body>
        <DetailHero
          tile={<Tile iconName={category?.icon} color={category?.color} size={48} />}
          title={budgetName(categories, budget)}
          meta={level === 2 ? "Ліміт перевищено на" : yearly ? "Лишилось цього року" : "Лишилось цього місяця"}
          amount={money(Math.abs(left))}
          tone={(["default", "warn", "danger"] as const)[level]}
          note={
            <Progress>
              <ProgressBar pct={budgetPercent(budget)} color={LEVEL_COLOR[level]} height={8} />
              <span>
                Витрачено {money(budget.spent)} з {money(budget.limit)}
              </span>
            </Progress>
          }
        />

        {((left > 0 && days > 1) || budget.carry > 0 || several) && (
          <Group>
            {left > 0 && days > 1 && (
              <Row
                title={perMonth ? "Можна витрачати на місяць" : "Можна витрачати на день"}
                subtitle={yearly ? "Щоб вистачило до кінця року" : "Щоб вистачило до кінця місяця"}
                trailing={<Amount>{money(share)}</Amount>}
              />
            )}
            {budget.carry > 0 && (
              <Row title="Перенесено" subtitle={`Невитрачене раніше, понад ${money(budget.amount)}`} trailing={<Amount>{money(budget.carry)}</Amount>} />
            )}
            {several && <Row title="Категорії" subtitle={budget.category_ids.map((c) => categoryLabel(categories, c)).filter(Boolean).join(", ")} wrapSubtitle />}
          </Group>
        )}

        {rows.length > 0 && (
          <Section title={yearly ? "Витрати цього року" : "Витрати цього місяця"}>
            <Group>
              {shown.map((tx) => (
                <TxRow
                  key={tx.id}
                  transaction={tx}
                  categories={categories}
                  accounts={accounts}
                  subtitle={[format(tx.date, "d MMMM", { locale: uk }), !tx.counterparty?.name && tx.note].filter(Boolean).join(" · ")}
                />
              ))}
              {rows.length > SHOWN && (
                <Row
                  onClick={() => setShowAll((v) => !v)}
                  title={<MoreLabel>{showAll ? "Згорнути" : rows.length === LIMIT ? `Показати останні ${LIMIT}` : `Показати всі ${rows.length}`}</MoreLabel>}
                />
              )}
            </Group>
          </Section>
        )}

        {months.length > 0 && (
          <Section title="Попередні місяці">
            <Group>
              {months.map((m) => (
                <Row
                  key={m.month}
                  title={monthName(m.month)}
                  subtitle={
                    <Past>
                      <ProgressBar pct={(m.total / scale) * 100} color={comparable && m.total > budget.amount ? "var(--m-warn)" : "var(--m-chart-before)"} />
                    </Past>
                  }
                  trailing={
                    <>
                      <Amount style={{ minWidth: 84 }}>{money(m.total)}</Amount>
                      {comparable && m.total > budget.amount && <Meta>понад ліміт</Meta>}
                    </>
                  }
                />
              ))}
            </Group>
          </Section>
        )}

      </Body>

      {editing && <BudgetSheet budget={budget} budgets={budgets} personal={isMine} onClose={() => setEditing(false)} />}
    </Page>
  );
}
