import { useState } from "react";
import { HiCheckCircle, HiOutlineCircleStack } from "react-icons/hi2";
import styled from "styled-components";

import { useIsMobile } from "../../../hooks/useIsMobile";
import { Amount, Group, Meta, Row, Section, SectionAction } from "../../../mobile/ui/Group";
import { MoneyText } from "../../../mobile/ui/Page";
import { Tile } from "../../../mobile/ui/Tile";
import { Legend } from "../Statistics/parts";
import { DataState } from "./DataState";
import { AccountSheet } from "./AccountSheet";
import { LineChart } from "./charts";
import { classColor, dayText, isNegative, isZero, money, percent, signed, signedPercent, yearly } from "./format";
import { FreeMoneySheet } from "./FreeMoneySheet";
import { InvestAdd } from "./lazySheets";
import { InvestScreen, Lazy } from "./layout";
import { InvestGoalSheet } from "./InvestGoalSheet";
import { Big, Change, CurrencySwitch, Dot, Facts, Label, Lead, ShareBar, Stack } from "./parts";
import { RiskSheet } from "./RiskSheet";
import { AttentionList, PayoutRow } from "./rows";
import { useOverview } from "./useInvest";
import { HideAmounts } from "../../../mobile/ui/HideAmounts";
import { useAmountsHidden } from "../../../utils/privacy";

// Огляд: скільки все зараз коштує, скільки з цього заробіток і що зробити далі.

const Step = styled.span<{ $done: boolean }>`
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  font-size: 15px;
  font-weight: 600;
  color: ${(p) => (p.$done ? "var(--m-accent)" : "var(--m-label-2)")};
  background: ${(p) => (p.$done ? "none" : "var(--m-fill)")};
`;

type Opened = null | "goal" | "risk" | "account" | "operation" | "free";

export default function InvestOverview() {
  useAmountsHidden();
  const isMobile = useIsMobile();
  const { data, ...query } = useOverview();
  const [opened, setOpened] = useState<Opened>(null);
  const close = () => setOpened(null);

  if (!data) {
    return (
      <InvestScreen tab title="Інвестиції">
        <DataState query={query} />
      </InvestScreen>
    );
  }

  const { currency, returns, steps, free } = data;
  const show = (value: string | number) => money(value, currency);
  const empty = !steps.operation;
  const held = !isZero(data.withdrawn);
  const invested = Number(data.contributed) - Number(data.withdrawn);
  const earned = data.result.total;
  const year = yearly(currency, returns.xirr, returns.xirr_uah, returns.xirr_usd);
  const settled = returns.days >= 90;
  // Порівнюємо з інфляцією лише гривневу дохідність: інфляція теж гривнева.
  const real = currency === "UAH" && settled && returns.real !== null ? Number(returns.real) : null;

  const stepList = [
    { done: steps.goal, title: "Навіщо відкладаєте", text: "Подушка, житло, навчання: поставте першу ціль", open: "goal" as const },
    { done: steps.profile, title: "Який ризик вам комфортний", text: "П'ять запитань, відповідь — скільки у що вкладати", open: "risk" as const },
    { done: steps.account, title: "Де тримаєте", text: "Дія, monobank, брокер, біржа чи гаманець", open: "account" as const },
    { done: steps.operation, title: "Що вже маєте чи купили", text: "Перша купівля або активи, які були раніше", open: "operation" as const },
  ];
  const next = stepList.findIndex((s) => !s.done);
  const start = !stepList.every((s) => s.done) && (
    <div data-tour="invest-start">
    <Section title={empty ? undefined : "Завершіть налаштування"}>
      <Group>
        {stepList.map((s, i) => (
          <Row
            key={s.title}
            onClick={() => setOpened(s.open)}
            leading={
              <Step $done={s.done} {...(s.done && { role: "img", "aria-label": "Зроблено" })}>
                {s.done ? <HiCheckCircle size={26} aria-hidden="true" /> : i + 1}
              </Step>
            }
            title={s.title}
            subtitle={s.done ? undefined : s.text}
            wrapSubtitle
            trailing={i === next ? <Meta style={{ color: "var(--m-accent)" }}>Почати</Meta> : undefined}
            chevron={i !== next && !s.done}
          />
        ))}
      </Group>
    </Section>
    </div>
  );

  const freeBlock = free && (
    <Section key="free" title="Вільні гроші">
      <Group>
        <Row
          onClick={() => setOpened("free")}
          leading={<Tile icon={<HiOutlineCircleStack size={20} />} tint="gray" />}
          title={isZero(free.free) ? "Спершу подушка безпеки" : "Можна інвестувати"}
          subtitle={
            isZero(free.free)
              ? `Бракує ${money(free.missing, "UAH")}`
              : (isZero(free.cushion) ? "Подушку врахуємо, коли з'являться витрати" : `Понад подушку на ${free.cushion_months} міс.`)
          }
          wrapSubtitle
          trailing={!isZero(free.free) && <Amount>{money(free.free, "UAH")}</Amount>}
          chevron
        />
      </Group>
    </Section>
  );

  const sheets = (
    <Lazy>
      {opened === "goal" && <InvestGoalSheet onClose={close} />}
      {opened === "risk" && <RiskSheet onClose={close} />}
      {opened === "account" && <AccountSheet open onOpenChange={close} />}
      {opened === "operation" && <InvestAdd open onOpenChange={close} />}
      {opened === "free" && free && <FreeMoneySheet free={free} onClose={close} />}
    </Lazy>
  );

  if (empty) {
    return (
      <InvestScreen tab title="Інвестиції" side={[freeBlock]}>
        <Lead>Тут видно, скільки коштують ваші облігації, акції, крипта й депозити разом, скільки вони заробили та коли чекати виплат. Програма лише рахує: купувати чи продавати за вас вона не може.</Lead>
        {start}
        {sheets}
      </InvestScreen>
    );
  }

  const legend = (
    <Legend>
      <span>
        <i style={{ color: "var(--m-chart-income)" }} />
        Коштує
      </span>
      <span>
        <i data-dashed="" style={{ color: "var(--m-chart-before)" }} />
        Вкладено
      </span>
    </Legend>
  );
  const points = data.series.map((p) => ({ date: p.date, main: Number(p.value), base: Number(p.invested) }));

  return (
    <InvestScreen
      tab
      title="Інвестиції"
      trailing={<CurrencySwitch />}
      side={[
        data.attention.length > 0 && (
          <Section key="attention" title="Зверніть увагу" action={<SectionAction to="/investments/advice">Усі поради</SectionAction>}>
            <AttentionList items={data.attention} />
          </Section>
        ),
        <Section key="classes" title="З чого складається" action={<SectionAction to="/investments/analytics">Аналітика</SectionAction>}>
          <Stack $gap={8}>
            <ShareBar slices={data.classes} />
            <Group>
              {data.classes.map((c) => (
                <Row
                  key={c.key}
                  leading={<Dot style={{ background: classColor(c.key) }} />}
                  title={c.name}
                  trailing={
                    <span>
                      <Meta>{percent(c.share, 0)}</Meta>&ensp;<Amount>{show(c.value)}</Amount>
                    </span>
                  }
                />
              ))}
            </Group>
          </Stack>
        </Section>,
        freeBlock,
      ]}
      below={[
        data.payouts.length > 0 && (
          <Section key="payouts" title="Найближчі виплати" action={<SectionAction to="/investments/payouts">Усі</SectionAction>}>
            <Group>
              {data.payouts.map((p) => (
                <PayoutRow key={p.id} payout={p} />
              ))}
            </Group>
          </Section>
        ),
      ]}
    >
      <Stack $gap={18}>
        <div data-tour="invest-value">
          <Label>Зараз усе разом коштує</Label>
          <Big>
            <MoneyText value={show(data.value)} />
            <HideAmounts />
          </Big>
        </div>
        <Facts>
          <div>
            <dt>{invested < 0 ? "Забрали понад вкладене" : held ? "Вкладено (без виведеного)" : "Вкладено"}</dt>
            <dd>{show(Math.abs(invested))}</dd>
          </div>
          <div>
            <dt>{isNegative(earned) ? "Зараз у мінусі" : "Заробіток"}</dt>
            <dd>
              <Change $value={earned}>{signed(earned, currency)}</Change>
              {!isZero(data.result.fx) && (
                <small>
                  самі активи {signed(Number(earned) - Number(data.result.fx), currency)}, курс {signed(data.result.fx, currency)}
                </small>
              )}
            </dd>
          </div>
          {year !== null && settled && (
            <div>
              <dt>Дохідність на рік</dt>
              <dd>
                {signedPercent(year)}
                {real !== null && <small>{Math.abs(real) < 0.05 ? "нарівні з інфляцією" : `на ${percent(Math.abs(real))} ${real > 0 ? "вище" : "нижче"} за інфляцію`}</small>}
              </dd>
            </div>
          )}
        </Facts>
        {points.length > 1 ? (
          <div>
            {!isMobile && legend}
            <LineChart points={points} mainName="Коштує" baseName="Вкладено" money={show} height={isMobile ? 190 : 260} idle={legend} />
          </div>
        ) : (
          <Lead>Графік з'явиться завтра: перший день лише почався.</Lead>
        )}
        {year !== null && !settled && <Lead>Дохідність на рік покажемо, коли від першої купівлі мине три місяці ({dayText(returns.since)} — початок). Раніше це число лише збиває з пантелику.</Lead>}
      </Stack>
      {start}
      {sheets}
    </InvestScreen>
  );
}
