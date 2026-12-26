import { useState } from "react";
import styled from "styled-components";

import type { AssetClass, InvestPlanRow } from "../../../services/apiInvest";
import { useDebounce } from "../../../hooks/useDebounce";
import { Footnote, RowInput, TextAction } from "../../../mobile/ui/Field";
import { Amount, Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { ActionButton, Actions } from "../../../mobile/ui/Page";
import { DataState } from "./DataState";
import { toInput, toNum } from "./decimal";
import { classColor, currencySign, isZero, money, percent } from "./format";
import { InvestAdd } from "./lazySheets";
import { InvestScreen, Lazy } from "./layout";
import { CurrencySwitch, Dot, Lead, Stack } from "./parts";
import { RiskSheet } from "./RiskSheet";
import { TargetsSheet } from "./TargetsSheet";
import { useOverview, usePlan } from "./useInvest";
import { useAmountsHidden } from "../../../utils/privacy";

// «Що докупити»: порівнюємо портфель із бажаним розподілом і підказуємо, куди
// спрямувати нові гроші. Продавати не радимо: дешевше вирівнювати докупівлями.

const Bar = styled.span`
  display: grid;
  gap: 6px;
  padding: 6px 0 0;
  white-space: normal;

  > span {
    position: relative;
    display: block;
    height: 8px;
    border-radius: 4px;
    background: var(--m-surface-2);
  }

  i {
    position: absolute;
    inset: 0 auto 0 0;
    border-radius: 4px;
  }

  b {
    position: absolute;
    top: -3px;
    bottom: -3px;
    width: 2px;
    border-radius: 1px;
    background: var(--m-label);
  }
`;

function ShareRow({ row }: { row: InvestPlanRow }) {
  const share = Number(row.share);
  const target = Number(row.target);
  const drift = Number(row.drift);
  return (
    <Row
      title={row.name}
      subtitle={
        <Bar>
          <span aria-hidden="true">
            <i style={{ width: `${Math.min(100, share)}%`, background: classColor(row.class) }} />
            {target > 0 && <b style={{ left: `calc(${Math.min(100, target)}% - 1px)` }} />}
          </span>
          {Math.abs(drift) < 1 ? "Стільки, як і хотіли" : `На ${percent(Math.abs(drift), 0)} ${drift > 0 ? "більше" : "менше"}, ніж хотіли`}
        </Bar>
      }
      trailing={
        <>
          <Amount>{percent(share, 0)}</Amount>
          <Meta>план {percent(target, 0)}</Meta>
        </>
      }
    />
  );
}

export default function InvestPlan() {
  useAmountsHidden();
  const [text, setText] = useState("");
  const fresh = useDebounce(toNum(text), 350);
  const { data, ...query } = usePlan(fresh);
  const { data: overview } = useOverview();
  const [opened, setOpened] = useState<null | "risk" | "targets" | "buy">(null);
  const close = () => setOpened(null);

  const sheets = (
    <Lazy>
      {opened === "risk" && <RiskSheet onClose={close} />}
      {opened === "targets" && data && <TargetsSheet plan={data} onClose={close} />}
      {opened === "buy" && <InvestAdd open start={{ kind: "buy" }} onOpenChange={close} />}
    </Lazy>
  );
  if (!data) {
    return (
      <InvestScreen title="Що докупити">
        <DataState query={query} />
      </InvestScreen>
    );
  }
  if (!data.has_targets) {
    return (
      <InvestScreen title="Що докупити">
        <Lead>Спершу вирішіть, яку частку тримати в облігаціях, акціях чи валюті. Далі ми показуватимемо, чого бракує, щоб нові гроші йшли туди, куди треба.</Lead>
        <Actions>
          <ActionButton $primary onClick={() => setOpened("risk")}>
            Пройти 5 запитань
          </ActionButton>
          <ActionButton onClick={() => setOpened("targets")}>Задати вручну</ActionButton>
        </Actions>
        {sheets}
      </InvestScreen>
    );
  }

  const { currency } = data;
  const profile = data.profiles.find((p) => p.code === data.profile);
  const buys = data.rows.filter((r) => Number(r.buy) > 0);
  const free = overview?.free;
  const suggestion = free && !isZero(free.free) && currency === "UAH" ? String(Math.floor(Number(free.free))) : "";
  const known = data.rows.filter((r) => Number(r.target) > 0 || Number(r.value) > 0);

  return (
    <InvestScreen
      title="Що докупити"
      trailing={<CurrencySwitch />}
      side={[
        <Section key="profile" title="Ваш профіль">
          <Group>
            <Row onClick={() => setOpened("risk")} title={profile?.name ?? "Не визначено"} subtitle={profile?.text ?? "П'ять коротких запитань"} wrapSubtitle trailing={<Meta style={{ color: "var(--m-accent)" }}>{profile ? "Змінити" : "Пройти"}</Meta>} />
          </Group>
          <Footnote>Це розрахунок за вашими ж частками, а не порада щось купити чи продати.</Footnote>
        </Section>,
      ]}
    >
      <Section title="Скільки хочете вкласти?">
        <Group $filled>
          <Row
            title={
              <RowInput
                $align="left"
                inputMode="decimal"
                aria-label="Сума, яку хочете вкласти"
                name="fresh"
                placeholder={suggestion ? `Напр. ${toInput(suggestion)}` : "Сума"}
                value={text}
                onChange={(e) => setText(e.target.value.replace(/[^\d.,\s\u00a0]/g, ""))}
              />
            }
            trailing={<Meta>{currencySign(currency)}</Meta>}
          />
        </Group>
        {suggestion && !text && (
          <Footnote>
            Вільних грошей у бюджеті: {money(suggestion, "UAH")}. <TextAction onClick={() => setText(toInput(suggestion))}>Підставити</TextAction>
          </Footnote>
        )}
      </Section>
      {fresh && buys.length > 0 && (
        <Section title="Куди спрямувати">
          <Group>
            {buys.map((r) => (
              <Row
                key={r.class}
                leading={<Dot style={{ background: classColor(r.class as AssetClass) }} />}
                title={r.name}
                subtitle={`Стане ${percent(r.share_to, 0)} з бажаних ${percent(r.target, 0)}`}
                trailing={<Amount>{money(r.buy, currency)}</Amount>}
              />
            ))}
          </Group>
          <Footnote>Конкретну облігацію чи фонд обираєте самі. Коли купите, запишіть операцію, і частки перерахуються.</Footnote>
          <Actions style={{ marginTop: 14 }}>
            <ActionButton onClick={() => setOpened("buy")}>Записати купівлю</ActionButton>
          </Actions>
        </Section>
      )}
      <Section title="Зараз і як хочеться" action={<TextAction onClick={() => setOpened("targets")}>Змінити</TextAction>}>
        <Stack $gap={6}>
          <Lead>
            {data.needs_action
              ? `Розподіл відхилився більше ніж на ${data.drift_pct}%. Вирівняти найпростіше новими внесками.`
              : "Розподіл близький до бажаного, робити нічого не треба."}
          </Lead>
          <Group>
            {known.map((r) => (
              <ShareRow key={r.class} row={r} />
            ))}
          </Group>
          <Footnote>Риска на смузі — бажана частка.</Footnote>
        </Stack>
      </Section>
      {sheets}
    </InvestScreen>
  );
}
