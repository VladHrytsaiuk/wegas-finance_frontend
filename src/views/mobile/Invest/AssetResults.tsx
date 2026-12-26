import type { ReactNode } from "react";
import styled from "styled-components";

import type { AssetClass, InvestAssetResult } from "../../../services/apiInvest";
import { desk } from "../../../desktop/pane";
import { Footnote } from "../../../mobile/ui/Field";
import { Group, Row, Section } from "../../../mobile/ui/Group";
import { currencyName, exact, isZero, price, signed, signedPercent } from "./format";
import { Change, ClassTile } from "./parts";
import { balanceText } from "../../../utils/privacy";

// Виписка по кожному активу: спершу що дав сам актив у своїй валюті, потім що
// додала чи забрала зміна курсу. Ці два рядки разом дають суму біля назви.

const Item = styled.div`
  & + & {
    border-top: 1px solid var(--m-separator);
  }

  ${desk} {
    & + & {
      margin: 0 12px;
      padding-top: 4px;
    }

    & + & > * {
      margin-left: -12px;
      margin-right: -12px;
      width: auto;
    }
  }
`;

const Lines = styled.dl`
  display: grid;
  gap: 6px;
  margin: 0;
  padding: 0 var(--row-x) 14px;
  font-size: 14px;
  line-height: 1.35;
  font-variant-numeric: tabular-nums;
`;

const Line = styled.div`
  display: flex;
  justify-content: space-between;
  gap: 12px;

  dt {
    min-width: 0;
    color: var(--m-label-2);
  }

  dd {
    margin: 0;
    flex-shrink: 0;
    text-align: right;
    white-space: nowrap;
  }

  small {
    display: block;
    font-size: 13px;
    color: var(--m-label-2);
  }
`;

const Entry = ({ label, note, children }: { label: string; note?: string; children: ReactNode }) => (
  <Line>
    <dt>
      {label}
      {note && <small>{note}</small>}
    </dt>
    <dd>{children}</dd>
  </Line>
);

const sum = (value: string, currency: string) => balanceText(exact(value, currency));
const change = (value: string, currency: string) => signed(value, currency, sum as typeof exact);

function Statement({ asset: a, currency }: { asset: InvestAssetResult; currency: string }) {
  const foreign = a.currency !== currency;
  // Те, що дав сам актив, уже у вибраній валюті: разом із курсом дає підсумок.
  const converted = String(Number(a.result.total) - Number(a.result.fx));
  return (
    <Lines>
      <Entry label="Купили за">{sum(a.cost, a.currency)}</Entry>
      {!isZero(a.proceeds) && <Entry label="Продали за">{sum(a.proceeds, a.currency)}</Entry>}
      {a.held && <Entry label="Зараз коштує">{sum(a.value, a.currency)}</Entry>}
      {!isZero(a.own.income) && <Entry label="Виплати">{change(a.own.income, a.currency)}</Entry>}
      {!isZero(a.own.fees) && <Entry label="Комісії">{change(a.own.fees, a.currency)}</Entry>}
      {foreign && (
        <>
          <Entry label="Приніс сам актив" note={isZero(a.own_pct) ? undefined : `${signedPercent(a.own_pct)} від купівлі`}>
            {change(a.own.total, a.currency)}
            <small>{change(converted, currency)}</small>
          </Entry>
          {!isZero(a.result.fx) && (
            <Entry label={`Зміна курсу, ${currencyName(a.currency).toLowerCase()}`} note={`був ${price(a.rate_then, currency)}, зараз ${price(a.rate_now, currency)}`}>
              {change(a.result.fx, currency)}
            </Entry>
          )}
        </>
      )}
    </Lines>
  );
}

export function AssetResults({ assets, currency }: { assets: InvestAssetResult[]; currency: string }) {
  if (assets.length === 0) return null;
  const foreign = assets.some((a) => a.currency !== currency);
  return (
    <Section title="По кожному активу">
      <Group>
        {assets.map((a) => (
          <Item key={a.instrument_id}>
            <Row
              to={`/investments/portfolio/${a.instrument_id}`}
              leading={<ClassTile type={a.class as AssetClass} />}
              title={a.name}
              trailing={<Change $value={a.result.total}>{signed(a.result.total, currency)}</Change>}
            />
            <Statement asset={a} currency={currency} />
          </Item>
        ))}
      </Group>
      {foreign && <Footnote>Сума біля назви складається з двох частин: що приніс сам актив і що змінив курс. «Був» означає середній курс НБУ на дні купівлі.</Footnote>}
    </Section>
  );
}
