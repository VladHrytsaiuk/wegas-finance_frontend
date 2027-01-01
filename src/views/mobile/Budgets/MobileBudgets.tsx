import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { HiPlus } from "react-icons/hi2";
import styled from "styled-components";

import { useSettings } from "../../../context/SettingsContext";
import { desk } from "../../../desktop/pane";
import { useBudgetDay, useBudgets, useCategories } from "../../../hooks/Budgets/useBudgets";
import { useUserRole } from "../../../hooks/useUserRole";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { daysText } from "../../../mobile/plural";
import { ScreenState } from "../../../mobile/ui/Loader";
import { Empty } from "../../../mobile/ui/Empty";
import { Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { NavBar, NavButton } from "../../../mobile/ui/NavBar";
import { Body, MoneyText, Page, ProgressBar } from "../../../mobile/ui/Page";
import { LargeTitle } from "../../../mobile/ui/Screen";
import { ScopeSwitch } from "../../../mobile/ui/ScopeSwitch";
import { formatMoney } from "../../../utils/helpers";
import { BudgetRow } from "./BudgetRow";
import { BudgetDaySheet } from "./BudgetDaySheet";
import { BudgetSheet } from "./BudgetSheet";
import { budgetLevel, budgetPercent, budgetMonth, budgetTotals, byFullness, daysLeft, LEVEL_COLOR, monthTitle } from "./budgets";

// Бюджети: скільки ще можна витратити цього місяця — разом і за категоріями.

const Total = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  font-size: 15px;
  line-height: 1.4;
  color: var(--m-label-2);

  p {
    margin: 0;
    text-wrap: pretty;
  }

  ${desk} {
    font-size: 14px;
  }
`;

const Left = styled.p`
  margin-top: -8px !important;
  font-size: 44px;
  line-height: 1.05;
  font-weight: 650;
  letter-spacing: -0.035em;
  color: var(--m-label);
  overflow-wrap: anywhere;

  small {
    font-size: 0.56em;
    color: var(--m-label-2);
  }

  ${desk} {
    font-size: 34px;
  }
`;

export default function MobileBudgets() {
  usePageTitle("Бюджети");
  const navigate = useNavigate();
  const { language } = useSettings();
  const { budgets, isLoading, isSuccess, isMine } = useBudgets();
  const categories = useCategories();
  const { startDay, supported } = useBudgetDay();
  const { role } = useUserRole();
  const [creating, setCreating] = useState(false);
  const [pickingDay, setPickingDay] = useState(false);
  const monthly = budgets.filter((b) => b.period === "month");
  const yearly = budgets.filter((b) => b.period === "year");

  const totals = budgetTotals(budgets, categories);
  const left = totals ? totals.limit - totals.spent : 0;
  const days = daysLeft(budgetMonth(startDay, new Date()).to);
  const money = (minor: number) => formatMoney(minor, totals?.currency, language, false);

  return (
    <Page>
      <NavBar
        backLabel="Ще"
        onBack={() => navigate("/more")}
        trailing={
          <NavButton type="button" aria-label="Новий ліміт" onClick={() => setCreating(true)}>
            <HiPlus size={24} aria-hidden="true" />
          </NavButton>
        }
      />
      <Body>
        <LargeTitle title="Бюджети" subtitle={monthTitle(startDay)} />
        <ScopeSwitch withPeople={false} />

        {totals && (
          <Total>
            <p>{left < 0 ? "Понад ліміти" : "Лишилось на місяць"}</p>
            <Left>
              <MoneyText value={money(Math.abs(left))} />
            </Left>
            <ProgressBar pct={budgetPercent(totals)} color={LEVEL_COLOR[budgetLevel(totals)]} height={8} />
            <p>
              Витрачено {money(totals.spent)} з {money(totals.limit)}.
              {left > 0 && days > 1 && ` До кінця місяця ${daysText(days)}: по ${money(left / days)} на день.`}
            </p>
          </Total>
        )}

        {monthly.length > 0 && (
          <Section title="За категоріями">
            <Group>
              {byFullness(monthly).map((b) => (
                <BudgetRow key={b.id} budget={b} categories={categories} language={language} />
              ))}
            </Group>
          </Section>
        )}

        {yearly.length > 0 && (
          <Section title="На рік">
            <Group>
              {byFullness(yearly).map((b) => (
                <BudgetRow key={b.id} budget={b} categories={categories} language={language} />
              ))}
            </Group>
          </Section>
        )}

        {budgets.length > 0 && supported && role !== "child" && (
          <Group>
            <Row onClick={() => setPickingDay(true)} title="Місяць починається" trailing={<Meta>{startDay}-го числа</Meta>} chevron />
          </Group>
        )}

        {isLoading && <ScreenState loading />}
        {isSuccess && budgets.length === 0 && (
          <Empty pose="biudzhet-spokiy" title="Лімітів ще немає" action={{ label: "Поставити ліміт", onClick: () => setCreating(true) }}>
            Поставте місячний ліміт на категорію, наприклад «Кафе», і тут буде видно, скільки ще можна витратити.
          </Empty>
        )}
      </Body>

      <BudgetDaySheet open={pickingDay} onOpenChange={setPickingDay} value={startDay} />

      {creating && (
        <BudgetSheet
          budgets={budgets}
          personal={isMine}
          onClose={() => setCreating(false)}
        />
      )}
    </Page>
  );
}
