import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { format, isSameMonth } from "date-fns";
import { uk } from "date-fns/locale";
import { HiOutlineArrowTrendingDown, HiOutlineChartPie } from "react-icons/hi2";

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
import { Body, MoneyText, Page, ProgressBar } from "../../../mobile/ui/Page";
import { LargeTitle } from "../../../mobile/ui/Screen";
import { ScopeSwitch } from "../../../mobile/ui/ScopeSwitch";
import { Tile } from "../../../mobile/ui/Tile";
import { getHasykWeekApi, type HasykWeek } from "../../../services/apiHasyk";
import { hideTip } from "../Overview/hiddenTips";
import { dayName, toDate } from "../Overview/serverTips";
import { Hero, HeroWords, Share } from "../Recap/parts";
import { AheadGroup, CategoryTile, SavedRow } from "../Recap/sections";
import { useRecapMoney } from "../Recap/useRecapMoney";

// Підсумок тижня: куди пішло, що вийшло краще й що попереду. Хвалимо лише за те,
// що видно з цифр, а за витрати не дорікаємо.

/** «22–28 грудня» або «29 грудня – 4 січня». */
function spanText(from: string, to: string) {
  const [a, b] = [toDate(from), toDate(to)];
  return isSameMonth(a, b) ? `${format(a, "d")}\u2060–\u2060${format(b, "d\u00a0MMMM", { locale: uk })}` : `${dayName(from)} – ${dayName(to)}`;
}

export default function MobileWeek() {
  usePageTitle("Підсумок тижня");
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { currency } = useSettings();
  const { owner } = useMoneyScope();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["stats", "hasyk", "week", owner ?? "", currency],
    queryFn: () => getHasykWeekApi(owner),
  });

  // Подивились — картка на Огляді своє зробила.
  const from = data?.from;
  useEffect(() => {
    if (from) hideTip(`week-${from}`);
  }, [from]);

  const title = <LargeTitle title="Тиждень" trailing={<ScopeSwitch />} />;
  const state = isLoading ? (
    <ScreenState loading />
  ) : isError ? (
    <Empty pose="pomylka" title="Не вдалося порахувати тиждень" action={{ label: "Повторити", onClick: () => void refetch() }}>
      Перевірте звʼязок і спробуйте ще раз.
    </Empty>
  ) : !data ? (
    <Empty pose="tyzhden" title="Підсумок скоро буде">Сервер ще на старій версії. Після оновлення тиждень зʼявиться тут сам.</Empty>
  ) : data.total === 0 && data.saved.length === 0 ? (
    <Empty pose="tykho" title="Тихий тиждень">{`За ${spanText(data.from, data.to)} операцій немає, тож і підсумовувати нічого.`}</Empty>
  ) : null;

  const hero = data && !state && <WeekHero week={data} />;
  const spent = data && !state && <Spent week={data} />;
  const better = data && !state && <Better week={data} family={!owner} />;
  const ahead = data && !state && <Ahead week={data} />;

  return (
    <Page>
      {isMobile ? (
        <>
          <NavBar backLabel="Огляд" onBack={() => navigate("/dashboard")} />
          <Body>
            {title}
            {state}
            {hero}
            {spent}
            {better}
            {ahead}
          </Body>
        </>
      ) : (
        <Columns>
          <Column style={state ? { gridColumn: "1 / -1" } : undefined}>
            <Block $fill={!!state}>
              {title}
              {state}
              {hero}
              {spent}
            </Block>
          </Column>
          {!state && (
            <Column>
              <Block>{better}</Block>
              <Block>{ahead}</Block>
            </Column>
          )}
        </Columns>
      )}
    </Page>
  );
}

function WeekHero({ week }: { week: HasykWeek }) {
  const money = useRecapMoney();
  const diff = week.total - week.previous;
  // Різниця в кілька гривень нічого не каже.
  const same = Math.abs(diff) * 20 < week.previous;
  return (
    <Hero>
      <HeroWords>
        <span>Витратили за {spanText(week.from, week.to)}</span>
        <strong>
          <MoneyText value={money(week.total, week.currency)} />
        </strong>
        {week.previous > 0 && (
          <span>{same ? "Майже стільки ж, як тижнем раніше" : `На ${money(Math.abs(diff), week.currency)} ${diff > 0 ? "більше" : "менше"}, ніж тижнем раніше`}</span>
        )}
      </HeroWords>
      <Hasyk pose="tyzhden" width={120} plays={2} />
    </Hero>
  );
}

function Spent({ week }: { week: HasykWeek }) {
  const money = useRecapMoney();
  const period = `period=custom&from=${week.from}&to=${week.to}`;
  if (week.top.length === 0) return null;
  return (
    <Section title="Куди пішло найбільше" action={<SectionAction to={`/statistics?${period}`}>Усе</SectionAction>}>
      <Group>
        {week.top.map((c) => (
          <Row
            key={c.id || c.name}
            to={c.id ? `/statistics/category/${c.id}?${period}` : undefined}
            leading={<CategoryTile id={c.id} />}
            title={c.name}
            subtitle={
              <Share>
                <ProgressBar pct={(c.total / week.total) * 100} />
                {c.usual > 0 && `Зазвичай близько ${money(c.usual, week.currency)}`}
              </Share>
            }
            wrapSubtitle
            trailing={<Amount>{money(c.total, week.currency)}</Amount>}
          />
        ))}
      </Group>
    </Section>
  );
}

function Better({ week, family }: { week: HasykWeek; family: boolean }) {
  const money = useRecapMoney();
  const { better, saved, budgets_ok: ok, budgets_total: total } = week;
  const rows = [
    ...saved.map((s, i) => <SavedRow key={`${s.goal_id}-${i}`} saved={s} />),
    better && (
      <Row
        key="better"
        to={`/statistics/category/${better.id}?period=custom&from=${week.from}&to=${week.to}`}
        leading={<Tile icon={<HiOutlineArrowTrendingDown size={20} />} tint="green" />}
        title={`Менше, ніж зазвичай: ${better.name}`}
        subtitle={`${money(better.total, week.currency)} замість звичних ${money(better.usual, week.currency)}`}
        wrapSubtitle
      />
    ),
    ok > 0 && (
      <Row
        key="budgets"
        to="/budgets"
        leading={<Tile icon={<HiOutlineChartPie size={20} />} tint="green" />}
        title={ok === total ? "Усі бюджети в межах ліміту" : `У межах ліміту ${ok} з ${total} бюджетів`}
        subtitle={family ? "Сімейні, від початку місяця" : "Ваші, від початку місяця"}
      />
    ),
  ].filter(Boolean);
  return (
    <Section title="Що вийшло краще">
      {rows.length > 0 ? <Group>{rows}</Group> : <Footnote>Цього разу без помітних змін, тиждень як тиждень.</Footnote>}
    </Section>
  );
}

function Ahead({ week }: { week: HasykWeek }) {
  const { lines, from, to } = week.ahead;
  return (
    <Section title={`Попереду, ${spanText(from, to)}`} action={<SectionAction to="/payments">Платежі</SectionAction>}>
      {lines.length > 0 ? (
        <AheadGroup ahead={week.ahead} currency={week.currency} day={(date) => format(toDate(date), "EEEE, d MMMM", { locale: uk })} />
      ) : (
        <Footnote>Регулярних платежів на ці дні немає.</Footnote>
      )}
    </Section>
  );
}
