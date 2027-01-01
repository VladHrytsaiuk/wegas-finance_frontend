import styled from "styled-components";

import { desk } from "../../../desktop/pane";
import type { HasykYear } from "../../../services/apiHasyk";
import { monthLetter, monthName } from "./recap";
import { useRecapMoney } from "./useRecapMoney";

const Chart = styled.ul`
  display: flex;
  align-items: flex-end;
  gap: 5px;
  height: 180px;
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    flex: 1;
    max-width: 56px;
    height: 100%;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    gap: 6px;
    font-size: 13px;
    text-align: center;
    color: var(--m-label-2);
  }

  span {
    border-radius: 5px 5px 2px 2px;
    background: var(--m-chart-expense);
    opacity: 0.45;
  }

  [data-mark] {
    color: var(--m-label);
    font-weight: 650;

    span {
      opacity: 1;
    }
  }

  ${desk} {
    gap: 10px;
    height: 220px;
  }
`;

/** Витрати по місяцях; найдорожчий і найощадніший яскравіші, їхні суми підписано нижче. */
export function YearBars({ year }: { year: HasykYear }) {
  const money = useRecapMoney();
  const top = Math.max(...year.months.map((m) => m.expense), 1);
  return (
    <Chart>
      {year.months.map((m) => (
        <li key={m.month} data-mark={m.month === year.dearest || m.month === year.cheapest || undefined} aria-label={`${monthName(m.month)}: ${money(m.expense, year.currency)}`} title={`${monthName(m.month)}: ${money(m.expense, year.currency)}`}>
          <span style={{ height: `${(m.expense / top) * 86}%`, minHeight: 2 }} />
          <i aria-hidden="true" style={{ fontStyle: "normal" }}>
            {monthLetter(m.month)}
          </i>
        </li>
      ))}
    </Chart>
  );
}
