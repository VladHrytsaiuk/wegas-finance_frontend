import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { HiOutlineArrowTrendingDown, HiOutlineArrowTrendingUp, HiOutlineCheckBadge, HiOutlineHandThumbUp } from "react-icons/hi2";

import { useSettings } from "../../../context/SettingsContext";
import { Block, Column, Columns } from "../../../desktop/Board";
import { useIsMobile } from "../../../hooks/useIsMobile";
import { useMoneyScope } from "../../../hooks/useMoneyScope";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { Empty } from "../../../mobile/ui/Empty";
import { Footnote } from "../../../mobile/ui/Field";
import { Amount, Group, Row, Section, SectionAction } from "../../../mobile/ui/Group";
import { Hasyk } from "../../../mobile/ui/Hasyk";
import { ScreenState } from "../../../mobile/ui/Loader";
import { NavBar } from "../../../mobile/ui/NavBar";
import { Body, MoneyText, Page } from "../../../mobile/ui/Page";
import { LargeTitle } from "../../../mobile/ui/Screen";
import { ScopeSwitch } from "../../../mobile/ui/ScopeSwitch";
import { Tile } from "../../../mobile/ui/Tile";
import { useUrlState } from "../../../mobile/useUrlState";
import { getHasykYearApi, type HasykYear } from "../../../services/apiHasyk";
import { hideTip } from "../Overview/hiddenTips";
import { dayName } from "../Overview/serverTips";
import { MonthHead } from "../Payments/MonthGrid";
import { Hero, HeroWords } from "./parts";
import { capital, monthName, spanQuery } from "./recap";
import { FlowGroup, LargestGroup, SavedRow, ShopsGroup, TopGroup } from "./sections";
import { Slide, SlideTitle, Stories } from "./Stories";
import { useRecapMoney } from "./useRecapMoney";
import { YearBars } from "./YearBars";

// Підсумок року. На телефоні це історії, які гортають убік, на ПК ті самі частини
// лежать поруч на одному екрані.

export default function MobileYear() {
  usePageTitle("Підсумок року");
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { currency } = useSettings();
  const { owner } = useMoneyScope();
  const [year, setYear] = useUrlState<string>("year", "");
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["stats", "hasyk", "year", owner ?? "", currency, year],
    queryFn: () => getHasykYearApi(owner, year || undefined),
  });

  const shown = data?.from.slice(0, 4) ?? "";
  useEffect(() => {
    if (shown) hideTip(`year-${shown}`);
  }, [shown]);

  const step = (by: number) => {
    const next = String(Number(shown) + by);
    setYear(next === data?.latest ? "" : next);
  };
  const first = data?.first.slice(0, 4);
  const steps = data && first && first < data.latest && (
    <MonthHead unit="рік" title={`${shown} рік`} onPrev={shown > first ? () => step(-1) : undefined} onNext={shown < data.latest ? () => step(1) : undefined} />
  );
  const title = <LargeTitle title={steps || !shown ? "Рік" : `${shown} рік`} trailing={<ScopeSwitch />} />;
  const state = isLoading ? (
    <ScreenState loading />
  ) : isError ? (
    <Empty pose="pomylka" title="Не вдалося порахувати рік" action={{ label: "Повторити", onClick: () => void refetch() }}>
      Перевірте звʼязок і спробуйте ще раз.
    </Empty>
  ) : !data ? (
    <Empty pose="tyzhden" title="Підсумок скоро буде">Сервер ще на старій версії. Після оновлення рік зʼявиться тут сам.</Empty>
  ) : data.income === 0 && data.expense === 0 ? (
    <Empty pose="tykho" title="За цей рік записів немає">{data.first && first! > shown ? "Перші операції зʼявилися пізніше." : "Перший підсумок буде, щойно мине рік з операціями."}</Empty>
  ) : null;

  if (isMobile && data && !state) {
    return <YearStories key={shown + (owner ?? "")} year={data} steps={steps} onClose={() => navigate("/statistics")} />;
  }

  const ready = data && !state ? data : null;
  return (
    <Page>
      {isMobile ? (
        <>
          <NavBar backLabel="Статистика" onBack={() => navigate("/statistics")} />
          <Body>
            {title}
            {steps}
            {state}
          </Body>
        </>
      ) : (
        <Columns>
          <Column style={state ? { gridColumn: "1 / -1" } : undefined}>
            <Block $fill={!!state}>
              {title}
              {steps}
              {state}
              {ready && (
                <>
                  <YearHero year={ready} />
                  <Section title="Прийшло й пішло">
                    <FlowGroup data={ready} />
                  </Section>
                  {ready.months.length > 1 && (
                    <Section title="Витрати по місяцях">
                      <Months year={ready} />
                    </Section>
                  )}
                </>
              )}
            </Block>
          </Column>
          {ready && (
            <Column>
              {ready.top.length > 0 && (
                <Block>
                  <Section title="Куди пішло найбільше" action={<SectionAction to={`/statistics?${spanQuery(ready.from, ready.to)}`}>Усе</SectionAction>}>
                    <TopGroup data={ready} before={beforeText(ready)} />
                  </Section>
                </Block>
              )}
              {ready.shops.length > 0 && (
                <Block>
                  <Section title="Де бували найчастіше">
                    <ShopsGroup data={ready} />
                  </Section>
                </Block>
              )}
              {ready.largest && (
                <Block>
                  <Section title="Найбільша витрата">
                    <LargestGroup row={ready.largest} />
                  </Section>
                </Block>
              )}
              {hasWins(ready) && (
                <Block>
                  <Section title="Що вдалося">
                    <Wins year={ready} />
                  </Section>
                </Block>
              )}
            </Column>
          )}
        </Columns>
      )}
    </Page>
  );
}

const yearOf = (year: HasykYear) => Number(year.from.slice(0, 4));
const beforeText = (year: HasykYear) => `За ${yearOf(year) - 1} рік`;
/** Облік почався посеред року: кажемо, з якого дня рахуємо. */
const startText = (year: HasykYear) => (year.first > `${yearOf(year)}-01-31` ? `Рахую від ${dayName(year.first)}: тоді був перший запис.` : "");
const hasWins = (year: HasykYear) => year.saved.length + year.goals.length + year.debts.length > 0;

function useCompare(year: HasykYear) {
  const money = useRecapMoney();
  const { previous, expense, currency } = year;
  if (!previous?.expense) return "";
  const diff = expense - previous.expense;
  const before = `за ${yearOf(year) - 1} рік`;
  return Math.abs(diff) * 20 < previous.expense ? `Майже стільки ж, як ${before}` : `На ${money(Math.abs(diff), currency)} ${diff > 0 ? "більше" : "менше"}, ніж ${before}`;
}

function YearHero({ year }: { year: HasykYear }) {
  const money = useRecapMoney();
  const compare = useCompare(year);
  const note = compare || startText(year);
  return (
    <Hero>
      <HeroWords>
        <span>Витратили за {yearOf(year)} рік</span>
        <strong>
          <MoneyText value={money(year.expense, year.currency)} />
        </strong>
        {note && <span>{note}</span>}
      </HeroWords>
      <Hasyk pose="sviata" width={120} plays={2} />
    </Hero>
  );
}

function Months({ year }: { year: HasykYear }) {
  const money = useRecapMoney();
  const row = (month: string, dear: boolean) => {
    const found = year.months.find((m) => m.month === month);
    return (
      found && (
        <Row
          to={`/month?month=${month}`}
          leading={<Tile icon={dear ? <HiOutlineArrowTrendingUp size={20} /> : <HiOutlineArrowTrendingDown size={20} />} tint={dear ? "orange" : "green"} />}
          title={capital(monthName(month))}
          subtitle={dear ? "Найдорожчий" : "Найощадніший"}
          trailing={<Amount>{money(found.expense, year.currency)}</Amount>}
        />
      )
    );
  };
  return (
    <>
      <YearBars year={year} />
      {year.dearest && (
        <Group>
          {row(year.dearest, true)}
          {row(year.cheapest, false)}
        </Group>
      )}
    </>
  );
}

function Wins({ year }: { year: HasykYear }) {
  return (
    <Group>
      {year.goals.map((g) => (
        <Row key={`goal-${g.id}`} to={`/goals/${g.id}`} leading={<Tile icon={<HiOutlineCheckBadge size={20} />} tint="green" />} title={`Зібрали на «${g.name}»`} />
      ))}
      {year.debts.map((d) => (
        <Row key={`debt-${d.id}`} to={`/debts/${d.id}`} leading={<Tile icon={<HiOutlineHandThumbUp size={20} />} tint="green" />} title={`Борг закрито: ${d.name}`} />
      ))}
      {year.saved.map((s, i) => <SavedRow key={`${s.goal_id}-${i}`} saved={s} />)}
    </Group>
  );
}

function YearStories({ year, steps, onClose }: { year: HasykYear; steps: React.ReactNode; onClose: () => void }) {
  const money = useRecapMoney();
  const compare = useCompare(year);
  const start = startText(year);
  const number = yearOf(year);
  const slides = [
    <Slide key="hello" center>
      <Hasyk pose="sviata" width={220} plays={2} />
      <SlideTitle big>Ваш {number} рік</SlideTitle>
      <p>{start || "Гасик усе порахував."} Гортайте вбік.</p>
      <ScopeSwitch />
      {steps}
    </Slide>,
    <Slide key="money">
      <SlideTitle>Витратили за рік</SlideTitle>
      <strong>
        <MoneyText value={money(year.expense, year.currency)} />
      </strong>
      {compare && <p>{compare}</p>}
      <FlowGroup data={year} />
    </Slide>,
    year.months.length > 1 && (
      <Slide key="months">
        <SlideTitle>Витрати по місяцях</SlideTitle>
        <Months year={year} />
      </Slide>
    ),
    year.top.length > 0 && (
      <Slide key="top">
        <SlideTitle>Куди пішло найбільше</SlideTitle>
        <TopGroup data={year} before={beforeText(year)} />
      </Slide>
    ),
    year.shops.length > 0 && (
      <Slide key="shops">
        <SlideTitle>Де бували найчастіше</SlideTitle>
        <ShopsGroup data={year} />
      </Slide>
    ),
    year.largest && (
      <Slide key="largest">
        <SlideTitle>Найбільша витрата</SlideTitle>
        <strong>
          <MoneyText value={money(year.largest.total, year.currency)} />
        </strong>
        <LargestGroup row={year.largest} />
      </Slide>
    ),
    <Slide key="wins" center={!hasWins(year)}>
      <Hasyk pose="uspikh" width={180} plays={2} />
      <SlideTitle>{hasWins(year) ? "Що вдалося" : "Рік записано"}</SlideTitle>
      {hasWins(year) ? <Wins year={year} /> : <Footnote>Гарного {number + 1} року!</Footnote>}
    </Slide>,
  ].filter(Boolean);
  return (
    <Stories label={`Підсумок ${number} року`} onClose={onClose}>
      {slides}
    </Stories>
  );
}
