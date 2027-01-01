import { useQuery } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { uk } from "date-fns/locale";
import { useNavigate } from "react-router-dom";
import styled from "styled-components";

import { useSettings } from "../../../context/SettingsContext";
import { Block, Column, Columns } from "../../../desktop/Board";
import { useIsMobile } from "../../../hooks/useIsMobile";
import { useMoneyScope } from "../../../hooks/useMoneyScope";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { plural } from "../../../mobile/plural";
import { Empty } from "../../../mobile/ui/Empty";
import { Footnote } from "../../../mobile/ui/Field";
import { Amount, Group, Row, Section, SectionAction } from "../../../mobile/ui/Group";
import { ScreenState } from "../../../mobile/ui/Loader";
import { NavBar } from "../../../mobile/ui/NavBar";
import { Body, MoneyText, Page } from "../../../mobile/ui/Page";
import { LargeTitle } from "../../../mobile/ui/Screen";
import { ScopeSwitch } from "../../../mobile/ui/ScopeSwitch";
import { Segmented } from "../../../mobile/ui/Segmented";
import { useUrlState } from "../../../mobile/useUrlState";
import { getHasykForecastApi } from "../../../services/apiHasyk";
import { useRecapMoney } from "../Recap/useRecapMoney";
import { ForecastChart } from "./ForecastChart";

// Прогноз залишку: скільки лишиться на рахунках, якщо жити як зазвичай і
// заплатити все, що стоїть у «Платежах».

const SPANS = [
  { value: "30", label: "30 днів" },
  { value: "60", label: "60 днів" },
  { value: "90", label: "90 днів" },
];

const Total = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 15px;
  line-height: 1.4;
  color: var(--m-label-2);

  strong {
    font-variant-numeric: normal;
    font-size: 38px;
    line-height: 1.1;
    font-weight: 650;
    letter-spacing: -0.03em;
    color: var(--m-label);
    overflow-wrap: anywhere;
  }

  small {
    font-size: 0.6em;
    color: var(--m-label-2);
  }
`;

const Warn = styled.span`
  color: var(--m-warn);
`;

const dayText = (day: string) => format(parseISO(day), "d\u00a0MMMM", { locale: uk });

export default function MobileForecast() {
  usePageTitle("Прогноз залишку");
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { currency } = useSettings();
  const { owner } = useMoneyScope();
  const show = useRecapMoney();
  const [asked, setSpan] = useUrlState<string>("days", "30");
  const span = SPANS.some((s) => s.value === asked) ? asked : "30";
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["stats", "hasyk", "forecast", owner ?? "", currency],
    queryFn: () => getHasykForecastApi(owner),
  });

  const title = <LargeTitle title="Прогноз" trailing={<ScopeSwitch />} />;
  const state = isLoading ? (
    <ScreenState loading />
  ) : isError ? (
    <Empty pose="pomylka" title="Не вдалося порахувати прогноз" action={{ label: "Повторити", onClick: () => void refetch() }}>
      Перевірте звʼязок і спробуйте ще раз.
    </Empty>
  ) : !data ? (
    <Empty pose="tyzhden" title="Прогноз скоро буде">Сервер ще на старій версії. Після оновлення прогноз зʼявиться тут сам.</Empty>
  ) : data.weeks === 0 && data.lines.length === 0 ? (
    <Empty pose="tykho" title="Прогнозувати ще рано" action={{ label: "Додати регулярний платіж", onClick: () => navigate("/payments") }}>
      Прогноз зʼявиться, коли будуть операції щонайменше за чотири тижні або регулярні платежі.
    </Empty>
  ) : null;

  const ready = data && !state ? data : null;
  const money = (minor: number) => show(minor, ready?.currency ?? currency);
  const days = ready?.days.slice(0, Number(span) + 1) ?? [];
  const end = days[days.length - 1];
  const lines = ready?.lines.filter((l) => l.date <= end.date) ?? [];
  // Якщо вже зараз мінус (кредитка), «гроші скінчаться» нічого не каже.
  const runsOut = ready && ready.start > 0 ? days.find((d) => d.mid < 0) : undefined;
  const mayRunOut = ready && ready.start > 0 && !runsOut ? days.find((d) => d.low < 0) : undefined;

  const main = ready && (
    <>
      <Segmented label="На скільки днів" options={SPANS} value={span} onChange={setSpan} />
      <Total>
        <span>Приблизно лишиться {dayText(end.date)}</span>
        <strong>
          <MoneyText value={money(end.mid)} />
        </strong>
        {end.low !== end.high && (
          <span>
            Від {money(end.low)} до {money(end.high)}
          </span>
        )}
        {runsOut && <Warn>Грошей може не вистачити вже {dayText(runsOut.date)}</Warn>}
        {mayRunOut && <Warn>У дорогий місяць гроші скінчаться {dayText(mayRunOut.date)}</Warn>}
      </Total>
      <ForecastChart days={days} money={money} />
    </>
  );

  const basis = ready && (
    <Section title="З чого пораховано">
      <Group>
        <Row title="Зараз на рахунках" trailing={<Amount>{money(ready.start)}</Amount>} />
        {ready.usual_income > 0 && (
          <Row title="Звичні доходи" subtitle="за 4 тижні" trailing={<Amount $tone="income">{`+${money(ready.usual_income)}`}</Amount>} />
        )}
        {ready.usual_expense > 0 && (
          <Row title="Звичні витрати" subtitle="за 4 тижні" trailing={<Amount>{`−${money(ready.usual_expense)}`}</Amount>} />
        )}
      </Group>
      <Footnote>
        {ready.weeks > 0
          ? `Звичне взято з останніх ${ready.weeks} ${plural(ready.weeks, "тижня", "тижнів", "тижнів")}, без регулярних платежів: вони рахуються окремо, у свої дні.`
          : "Операцій ще замало, тож звичних витрат тут немає: лише регулярні платежі."}
      </Footnote>
    </Section>
  );

  const planned = ready && (
    <Section title="За розкладом" action={<SectionAction to="/payments">Платежі</SectionAction>}>
      {lines.length > 0 ? (
        <Group>
          {lines.map((l, i) => (
            <Row
              key={`${l.date}-${l.title}-${i}`}
              title={l.title}
              subtitle={dayText(l.date)}
              trailing={<Amount $tone={l.amount > 0 ? "income" : "default"}>{`${l.amount > 0 ? "+" : "−"}${money(Math.abs(l.amount))}`}</Amount>}
            />
          ))}
        </Group>
      ) : (
        <Footnote>Регулярних платежів і доходів на ці дні немає. Додайте зарплату чи оренду, і прогноз стане точнішим.</Footnote>
      )}
    </Section>
  );

  return (
    <Page>
      {isMobile ? (
        <>
          <NavBar backLabel="Платежі" onBack={() => navigate("/payments")} />
          <Body>
            {title}
            {state}
            {main}
            {basis}
            {planned}
          </Body>
        </>
      ) : (
        <Columns>
          <Column style={state ? { gridColumn: "1 / -1" } : undefined}>
            <Block $fill={!!state}>
              {title}
              {state}
              {main}
            </Block>
          </Column>
          {!state && (
            <Column>
              <Block>{basis}</Block>
              <Block>{planned}</Block>
            </Column>
          )}
        </Columns>
      )}
    </Page>
  );
}
