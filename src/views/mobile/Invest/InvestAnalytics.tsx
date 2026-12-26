import { useState } from "react";
import styled from "styled-components";

import type { AssetClass, InvestSlice } from "../../../services/apiInvest";
import { useIsMobile } from "../../../hooks/useIsMobile";
import { Empty } from "../../../mobile/ui/Empty";
import { Footnote } from "../../../mobile/ui/Field";
import { Amount, Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { Chip, WrapRow } from "../../../mobile/ui/Chips";
import { useUrlState } from "../../../mobile/useUrlState";
import { Breakdown, Legend } from "../Statistics/parts";
import { ShareRing } from "../Statistics/ShareRing";
import { AssetResults } from "./AssetResults";
import { DataState } from "./DataState";
import { LineChart } from "./charts";
import { classColor, countryName, currencyName, dayText, isNegative, isZero, money, percent, signed, signedPercent, sliceColor, yearly } from "./format";
import { InvestScreen } from "./layout";
import { Change, CurrencySwitch, Dot, Facts, Lead, Stack } from "./parts";
import { AttentionList } from "./rows";
import { useAnalytics } from "./useInvest";
import { useAmountsHidden } from "../../../utils/privacy";

// Аналітика простими словами: скільки заробили і на чому, як це проти інфляції,
// чи не лежить усе в одному місці, і скільки всього грошей у вас разом.

type By = "class" | "currency" | "account" | "country" | "instrument";
const BY: { value: By; label: string }[] = [
  { value: "class", label: "Вид" },
  { value: "currency", label: "Валюта" },
  { value: "account", label: "Де лежить" },
  { value: "country", label: "Країна" },
  { value: "instrument", label: "Актив" },
];
const TOP = 6;
const TO: Record<string, string> = { UAH: "гривні", USD: "долара", EUR: "євро" };

const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
  font-size: 15px;
  font-variant-numeric: tabular-nums;

  th,
  td {
    padding: 11px 0;
    text-align: right;
    font-weight: 400;
    vertical-align: top;
  }

  th:first-child,
  td:first-child {
    text-align: left;
    padding-right: 12px;
  }

  td + td,
  th + th {
    padding-left: 12px;
  }

  thead th {
    padding-top: 0;
    font-size: 13px;
    color: var(--m-label-2);
  }

  tbody tr {
    border-top: 1px solid var(--m-separator);
  }

  tbody th {
    font-weight: 500;
  }
`;

const nameOf = (by: By, slice: InvestSlice) => (by === "country" ? countryName(slice.name) : by === "currency" ? currencyName(slice.name) : slice.name);

export default function InvestAnalytics() {
  useAmountsHidden();
  const isMobile = useIsMobile();
  const { data, ...query } = useAnalytics();
  const [by, setBy] = useUrlState<By>("by", "class", BY.map((x) => x.value));
  const [active, setActive] = useState<string | null>(null);

  if (!data) {
    return (
      <InvestScreen title="Аналітика">
        <DataState query={query} />
      </InvestScreen>
    );
  }
  if (isZero(data.value) && isZero(data.contributed)) {
    return (
      <InvestScreen title="Аналітика">
        <Empty pose="investytsii" title="Рахувати ще нічого">Аналітика зʼявиться після першої операції.</Empty>
      </InvestScreen>
    );
  }

  const { currency, returns, result } = data;
  const show = (value: string | number) => money(value, currency);
  const inUah = currency === "UAH";
  const year = yearly(currency, returns.xirr, returns.xirr_uah, returns.xirr_usd);
  const time = yearly(currency, returns.twr, returns.twr_uah, returns.twr_usd);
  const settled = returns.days >= 90;

  const slices = data.allocation[by].filter((s) => Number(s.value) > 0);
  const color = (s: InvestSlice, i: number) => (by === "class" ? classColor(s.key) : sliceColor(i));
  const ringed = slices.slice(0, TOP).map((s, i) => ({ key: s.key, name: nameOf(by, s), color: color(s, i), percent: Number(s.share), total: Number(s.value) }));
  const rest = slices.slice(TOP);
  if (rest.length) ringed.push({ key: "rest", name: "Решта", color: "var(--m-switch-off)", percent: rest.reduce((n, s) => n + Number(s.share), 0), total: rest.reduce((n, s) => n + Number(s.value), 0) });
  const highlight = (e: React.MouseEvent<HTMLDivElement>) => {
    const line = (e.target as HTMLElement).closest("[data-row]");
    const slice = line && slices[[...e.currentTarget.querySelectorAll("[data-row]")].indexOf(line)];
    setActive(slice ? (ringed.some((x) => x.key === slice.key) ? slice.key : "rest") : null);
  };

  const parts = [
    { title: "Активи подорожчали", minus: "Активи подешевшали", value: result.price },
    { title: "Купони, дивіденди, відсотки", value: result.income },
    { title: "Зміна курсів валют", text: `Як ваші інші валюти змінилися до ${TO[currency] ?? currency}`, value: result.fx },
    { title: "Комісії", minus: "Комісії", value: result.fees },
  ].filter((p) => !isZero(p.value));

  const worth = data.net_worth.map((p) => ({ date: p.date, main: Number(p.cash) + Number(p.investments), base: Number(p.investments) }));
  const last = data.net_worth[data.net_worth.length - 1];

  const allocation = (
    <Section key="allocation" title="Як розподілено">
      <Breakdown>
        <WrapRow role="group" aria-label="Як ділити">
          {BY.map((x) => (
            <Chip key={x.value} $active={by === x.value} aria-pressed={by === x.value} onClick={() => setBy(x.value)}>
              {x.label}
            </Chip>
          ))}
        </WrapRow>
        <ShareRing slices={ringed} title="Усього" total={Number(data.value)} money={show} active={active} onActive={setActive} />
        <Group onMouseOver={highlight} onMouseLeave={() => setActive(null)}>
          {slices.map((s, i) => (
            <Row
              key={s.key}
              to={by === "instrument" && s.key.includes("-") ? `/investments/portfolio/${s.key}` : undefined}
              leading={<Dot style={{ background: color(s, i) }} />}
              title={nameOf(by, s)}
              trailing={
                <span>
                  <Meta>{percent(s.share)}</Meta>&ensp;<Amount>{show(s.value)}</Amount>
                </span>
              }
            />
          ))}
        </Group>
      </Breakdown>
    </Section>
  );
  const warnings = data.warnings.length > 0 && (
    <Section key="warnings" title="Чи не забагато в одному місці">
      <AttentionList items={data.warnings} />
    </Section>
  );
  const byClass = data.by_class.length > 1 && (
    <Section key="classes" title="На чому заробили">
      <Group>
        {[...data.by_class]
          .sort((a, b) => Number(b.result.total) - Number(a.result.total))
          .map((c) => (
            <Row
              key={c.key}
              leading={<Dot style={{ background: classColor(c.key as AssetClass) }} />}
              title={c.name}
              subtitle={`Зараз ${show(c.value)}`}
              trailing={<Change $value={c.result.total}>{signed(c.result.total, currency)}</Change>}
            />
          ))}
      </Group>
    </Section>
  );
  const years = data.years.length > 0 && (
    <Section key="years" title="За роками">
      <Table>
        <thead>
          <tr>
            <th scope="col">Рік</th>
            <th scope="col">Від продажу</th>
            <th scope="col">Виплати</th>
            <th scope="col">Комісії</th>
          </tr>
        </thead>
        <tbody>
          {data.years.map((y) => (
            <tr key={y.year}>
              <th scope="row">{y.year}</th>
              <td>{signed(y.realized, currency)}</td>
              <td>{show(y.income)}</td>
              <td>{show(y.fees)}</td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Section>
  );
  const worthLegend = (
    <Legend>
      <span>
        <i style={{ color: "var(--m-chart-income)" }} />
        Разом
      </span>
      <span>
        <i data-dashed="" style={{ color: "var(--m-chart-before)" }} />З них інвестиції
      </span>
    </Legend>
  );
  const capital = worth.length > 1 && last && (
    <Section key="capital" title="Увесь ваш капітал">
      <Stack $gap={14}>
        <Lead>
          Гроші на рахунках і інвестиції разом: <strong>{show(Number(last.cash) + Number(last.investments))}</strong>
        </Lead>
        <div>
          {!isMobile && worthLegend}
          <LineChart points={worth} mainName="Разом" baseName="Інвестиції" money={show} height={isMobile ? 190 : 240} idle={worthLegend} />
        </div>
      </Stack>
    </Section>
  );

  return (
    <InvestScreen title="Аналітика" trailing={<CurrencySwitch />} side={[warnings, allocation, byClass]} below={[capital, years]}>
      <Section title={isNegative(result.total) ? "Поки що в мінусі" : "Скільки заробили"}>
        <Stack $gap={16}>
          <Facts>
            <div>
              <dt>Усього</dt>
              <dd>
                <Change $value={result.total}>{signed(result.total, currency)}</Change>
                <small>з {dayText(returns.since)}</small>
              </dd>
            </div>
            <div>
              <dt>Уже у вас</dt>
              <dd>
                {signed(data.realized, currency)}
                <small>купони, виплати, продажі</small>
              </dd>
            </div>
            <div>
              <dt>Поки на папері</dt>
              <dd>
                {signed(data.unrealized, currency)}
                <small>якби продали все зараз</small>
              </dd>
            </div>
          </Facts>
          <Group>
            {parts.map((p) => (
              <Row key={p.title} title={isNegative(p.value) ? (p.minus ?? p.title) : p.title} subtitle={p.text} wrapSubtitle trailing={<Change $value={p.value}>{signed(p.value, currency)}</Change>} />
            ))}
          </Group>
        </Stack>
      </Section>
      <AssetResults assets={data.assets ?? []} currency={currency} />
      {settled && year !== null && (
        <Section title="Чи вигідно">
          <Facts>
            <div>
              <dt>Ваша дохідність</dt>
              <dd>
                {signedPercent(year)}
                <small>на рік, з урахуванням дат внесків</small>
              </dd>
            </div>
            {inUah && returns.inflation !== null && (
              <div>
                <dt>Інфляція</dt>
                <dd>
                  {percent(returns.inflation)}
                  <small>у середньому на рік</small>
                </dd>
              </div>
            )}
            {inUah && returns.xirr_usd !== null && (
              <div>
                <dt>Якщо рахувати в доларах</dt>
                <dd>
                  {signedPercent(returns.xirr_usd)}
                  <small>на рік</small>
                </dd>
              </div>
            )}
            {time !== null && (
              <div>
                <dt>Самі активи</dt>
                <dd>
                  {signedPercent(time)}
                  <small>на рік, без впливу того, коли ви докладали</small>
                </dd>
              </div>
            )}
          </Facts>
          {inUah && returns.real !== null && (
            <Footnote>
              {Number(returns.real) > 0.05
                ? `Після інфляції ваші гроші ростуть на ${percent(returns.real)} на рік.`
                : Number(returns.real) < -0.05
                  ? `Інфляція поки випереджає портфель на ${percent(Math.abs(Number(returns.real)))} на рік.`
                  : "Портфель росте нарівні з інфляцією."}
            </Footnote>
          )}
        </Section>
      )}
      {!settled && <Lead>Дохідність на рік порахуємо, коли мине три місяці від першої операції.</Lead>}
    </InvestScreen>
  );
}
