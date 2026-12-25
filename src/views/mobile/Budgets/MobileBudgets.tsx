import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { uk } from "date-fns/locale";
import { HiPlus } from "react-icons/hi2";
import styled from "styled-components";

import { useSettings } from "../../../context/SettingsContext";
import { desk } from "../../../desktop/pane";
import { useBudgets, useCategories } from "../../../hooks/Budgets/useBudgets";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { daysText } from "../../../mobile/plural";
import { ScreenState } from "../../../mobile/ui/Loader";
import { Empty } from "../../../mobile/ui/Empty";
import { Group, Section } from "../../../mobile/ui/Group";
import { NavBar, NavButton } from "../../../mobile/ui/NavBar";
import { Body, MoneyText, Page, ProgressBar } from "../../../mobile/ui/Page";
import { LargeTitle } from "../../../mobile/ui/Screen";
import { ScopeSwitch } from "../../../mobile/ui/ScopeSwitch";
import { formatMoney } from "../../../utils/helpers";
import { BudgetRow } from "./BudgetRow";
import { BudgetSheet } from "./BudgetSheet";
import { budgetLevel, budgetPercent, budgetTotals, byFullness, daysLeftInMonth, LEVEL_COLOR } from "./budgets";

// Бюджети: скільки ще можна витратити цього місяця — разом і за категоріями.

const Total = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  font-size: 15px;
  line-height: 1.4;
  color: var(--m-label-2);
  font-variant-numeric: tabular-nums;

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
  const [creating, setCreating] = useState(false);

  const totals = budgetTotals(budgets, categories);
  const left = totals ? totals.amount - totals.spent : 0;
  const days = daysLeftInMonth();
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
        <LargeTitle title="Бюджети" subtitle={format(new Date(), "LLLL yyyy", { locale: uk })} />
        <ScopeSwitch withPeople={false} />

        {totals && (
          <Total>
            <p>{left < 0 ? "Понад ліміти" : "Лишилось на місяць"}</p>
            <Left>
              <MoneyText value={money(Math.abs(left))} />
            </Left>
            <ProgressBar pct={budgetPercent(totals)} color={LEVEL_COLOR[budgetLevel(totals)]} height={8} />
            <p>
              Витрачено {money(totals.spent)} з {money(totals.amount)}.
              {left > 0 && days > 1 && ` До кінця місяця ${daysText(days)}: по ${money(left / days)} на день.`}
            </p>
          </Total>
        )}

        {budgets.length > 0 && (
          <Section title="За категоріями">
            <Group>
              {byFullness(budgets).map((b) => (
                <BudgetRow key={b.id} budget={b} categories={categories} language={language} />
              ))}
            </Group>
          </Section>
        )}

{isLoading && <ScreenState loading>Завантаження…</ScreenState>}
        {isSuccess && budgets.length === 0 && (
          <Empty pose="biudzhet-spokiy" title="Лімітів ще немає" action={{ label: "Поставити ліміт", onClick: () => setCreating(true) }}>
            Поставте місячний ліміт на категорію, наприклад «Кафе», і тут буде видно, скільки ще можна витратити.
          </Empty>
        )}
      </Body>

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
