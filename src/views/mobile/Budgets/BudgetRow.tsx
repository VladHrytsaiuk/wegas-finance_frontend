import styled from "styled-components";

import { categoryLabel } from "../../../mobile/categoryLabel";
import { Amount, Meta, Row } from "../../../mobile/ui/Group";
import { ProgressBar } from "../../../mobile/ui/Page";
import { Tile } from "../../../mobile/ui/Tile";
import type { Budget } from "../../../services/apiBudgets";
import type { Category } from "../../../types";
import { formatMoney } from "../../../utils/helpers";
import { budgetLevel, budgetPercent, LEVEL_COLOR } from "./budgets";

const Sub = styled.span`
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 4px;
`;

interface BudgetRowProps {
  budget: Budget;
  categories: Category[];
  language: string;
}

/** Рядок ліміту: праворуч те, заради чого сюди дивляться, — скільки лишилось. */
export function BudgetRow({ budget, categories, language }: BudgetRowProps) {
  const category = categories.find((c) => c.id === budget.category_id);
  const level = budgetLevel(budget);
  const money = (minor: number) => formatMoney(minor, budget.currency, language, false);
  const left = budget.amount - budget.spent;
  return (
    <Row
      to={`/budgets/${budget.id}`}
      leading={<Tile iconName={category?.icon} color={category?.color} size={40} />}
      title={categoryLabel(categories, budget.category_id) ?? "Категорія"}
      subtitle={
        <Sub>
          <ProgressBar pct={budgetPercent(budget)} color={LEVEL_COLOR[level]} />
          <span>
            {money(budget.spent)} з {money(budget.amount)}
          </span>
        </Sub>
      }
      wrapSubtitle
      trailing={
        <>
          <Amount style={level ? { color: LEVEL_COLOR[level] } : undefined}>{money(Math.abs(left))}</Amount>
          {/* Однакова ширина праворуч: смужки рядків можна порівняти. */}
          <Meta style={{ minWidth: 84 }}>{left < 0 ? "понад ліміт" : "лишилось"}</Meta>
        </>
      }
    />
  );
}
