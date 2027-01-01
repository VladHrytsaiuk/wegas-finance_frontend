import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { HiOutlineArrowTrendingDown, HiOutlineArrowTrendingUp, HiOutlineChartPie } from "react-icons/hi2";

import { useSettings } from "../../../context/SettingsContext";
import { Block, Column, Columns } from "../../../desktop/Board";
import { useIsMobile } from "../../../hooks/useIsMobile";
import { useMoneyScope } from "../../../hooks/useMoneyScope";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { Empty } from "../../../mobile/ui/Empty";
import { Footnote } from "../../../mobile/ui/Field";
import { Group, Row, Section, SectionAction } from "../../../mobile/ui/Group";
import { Hasyk } from "../../../mobile/ui/Hasyk";
import { ScreenState } from "../../../mobile/ui/Loader";
import { NavBar } from "../../../mobile/ui/NavBar";
import { Body, MoneyText, Page } from "../../../mobile/ui/Page";
import { LargeTitle } from "../../../mobile/ui/Screen";
import { ScopeSwitch } from "../../../mobile/ui/ScopeSwitch";
import { Tile } from "../../../mobile/ui/Tile";
import { useUrlState } from "../../../mobile/useUrlState";
import { getHasykMonthApi, type HasykMonth } from "../../../services/apiHasyk";
import { hideTip } from "../Overview/hiddenTips";
import { dayName } from "../Overview/serverTips";
import { MonthHead } from "../Payments/MonthGrid";
import { shiftMonth } from "../Payments/planned";
import { Hero, HeroWords } from "./parts";
import { capital, inMonth, monthName, monthYear, spanQuery } from "./recap";
import { AheadGroup, FlowGroup, LargestGroup, SavedRow, TopGroup } from "./sections";
import { useRecapMoney } from "./useRecapMoney";

// Підсумок місяця: скільки прийшло й пішло, на що найбільше, що помітно змінилося
// й що треба сплатити далі. Минулі місяці гортаються до першого запису.

export default function MobileMonth() {
  usePageTitle("Підсумок місяця");
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { currency } = useSettings();
  const { owner } = useMoneyScope();
  const [month, setMonth] = useUrlState<string>("month", "");
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["stats", "hasyk", "month", owner ?? "", currency, month],
    queryFn: () => getHasykMonthApi(owner, month || undefined),
  });

  const shown = data?.from.slice(0, 7) ?? "";
  // Подивились — картка на Огляді своє зробила.
  useEffect(() => {
    if (shown) hideTip(`month-${shown}`);
  }, [shown]);

  const step = (by: number) => {
    const next = shiftMonth(shown, by);
    setMonth(next === data?.latest ? "" : next);
  };
  const first = data?.first.slice(0, 7);
  const title = <LargeTitle title="Місяць" trailing={<ScopeSwitch />} />;
  const steps = data && first && first <= data.latest && (
    <MonthHead title={monthYear(shown)} onPrev={shown > first ? () => step(-1) : undefined} onNext={shown < data.latest ? () => step(1) : undefined} />
  );
  const state = isLoading ? (
    <ScreenState loading />
  ) : isError ? (
    <Empty pose="pomylka" title="Не вдалося порахувати місяць" action={{ label: "Повторити", onClick: () => void refetch() }}>
      Перевірте звʼязок і спробуйте ще раз.
    </Empty>
  ) : !data ? (
    <Empty pose="tyzhden" title="Підсумок скоро буде">Сервер ще на старій версії. Після оновлення місяць зʼявиться тут сам.</Empty>
  ) : data.income === 0 && data.expense === 0 ? (
    <Empty pose="tykho" title="Тихий місяць">{`${capital(inMonth(shown))} операцій немає, тож і підсумовувати нічого.`}</Empty>
  ) : null;

  const ready = data && !state ? data : null;
  const main = ready && (
    <>
      <MonthHero month={ready} />
      <Section title="Прийшло й пішло">
        <FlowGroup data={ready} />
      </Section>
      {ready.top.length > 0 && (
        <Section title="Куди пішло найбільше" action={<SectionAction to={`/statistics?${spanQuery(ready.from, ready.to)}`}>Усе</SectionAction>}>
          <TopGroup data={ready} before={capital(inMonth(shiftMonth(shown, -1)))} />
        </Section>
      )}
    </>
  );
  const changes = ready && <Changes month={ready} family={!owner} />;
  const largest = ready?.largest && (
    <Section title="Найбільша витрата">
      <LargestGroup row={ready.largest} />
    </Section>
  );
  const ahead = ready?.ahead && (
    <Section title={`Попереду ${inMonth(ready.ahead.from).replace("у", "в")}`} action={<SectionAction to="/payments">Платежі</SectionAction>}>
      {ready.ahead.lines.length > 0 ? <AheadGroup ahead={ready.ahead} currency={ready.currency} day={dayName} /> : <Footnote>Регулярних платежів більше немає.</Footnote>}
    </Section>
  );

  return (
    <Page>
      {isMobile ? (
        <>
          <NavBar backLabel="Статистика" onBack={() => navigate("/statistics")} />
          <Body>
            {title}
            {steps}
            {state}
            {main}
            {changes}
            {largest}
            {ahead}
          </Body>
        </>
      ) : (
        <Columns>
          <Column style={state ? { gridColumn: "1 / -1" } : undefined}>
            <Block $fill={!!state}>
              {title}
              {steps}
              {state}
              {main}
            </Block>
          </Column>
          {!state && (
            <Column>
              {changes && <Block>{changes}</Block>}
              {largest && <Block>{largest}</Block>}
              {ahead && <Block>{ahead}</Block>}
            </Column>
          )}
        </Columns>
      )}
    </Page>
  );
}

function MonthHero({ month }: { month: HasykMonth }) {
  const money = useRecapMoney();
  const { previous, expense, currency, from } = month;
  const diff = previous ? expense - previous.expense : 0;
  // Різниця в кілька гривень нічого не каже.
  const same = !!previous && Math.abs(diff) * 20 < previous.expense;
  const before = inMonth(shiftMonth(from.slice(0, 7), -1));
  return (
    <Hero>
      <HeroWords>
        <span>Витратили за {monthName(from)}</span>
        <strong>
          <MoneyText value={money(expense, currency)} />
        </strong>
        {!!previous?.expense && <span>{same ? `Майже стільки ж, як ${before}` : `На ${money(Math.abs(diff), currency)} ${diff > 0 ? "більше" : "менше"}, ніж ${before}`}</span>}
      </HeroWords>
      <Hasyk pose="statystyka" width={120} plays={2} />
    </Hero>
  );
}

function Changes({ month, family }: { month: HasykMonth; family: boolean }) {
  const money = useRecapMoney();
  const { more, less, saved, budgets_ok: ok, budgets_total: total, currency } = month;
  const change = (c: HasykMonth["more"], grew: boolean) =>
    c && (
      <Row
        key={grew ? "more" : "less"}
        to={`/statistics/category/${c.id}?${spanQuery(month.from, month.to)}`}
        leading={<Tile icon={grew ? <HiOutlineArrowTrendingUp size={20} /> : <HiOutlineArrowTrendingDown size={20} />} tint={grew ? "orange" : "green"} />}
        title={`${grew ? "Більше" : "Менше"}, ніж зазвичай: ${c.name}`}
        subtitle={`${money(c.total, currency)} замість звичних ${money(c.usual, currency)}`}
        wrapSubtitle
      />
    );
  // Ліміти памʼятаємо лише теперішні: для давніших місяців кажемо про це прямо.
  const whose = family ? "Сімейні" : "Ваші";
  const rows = [
    ...saved.map((s, i) => <SavedRow key={`${s.goal_id}-${i}`} saved={s} />),
    change(less, false),
    change(more, true),
    total > 0 && (
      <Row
        key="budgets"
        to="/budgets"
        leading={<Tile icon={<HiOutlineChartPie size={20} />} tint={ok === total ? "green" : "gray"} />}
        title={ok === total ? "Усі бюджети в межах ліміту" : `У межах ліміту ${ok} з ${total} бюджетів`}
        subtitle={month.from.startsWith(month.latest) ? whose : `${whose}, за теперішніми лімітами`}
      />
    ),
  ].filter(Boolean);
  if (rows.length === 0) return null;
  return (
    <Section title="Що помітно">
      <Group>{rows}</Group>
    </Section>
  );
}
