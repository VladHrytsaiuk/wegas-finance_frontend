import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { format, isSameMonth } from "date-fns";
import { uk } from "date-fns/locale";
import { HiOutlineArrowTrendingDown, HiOutlineCalendarDays, HiOutlineChartPie, HiOutlineFlag } from "react-icons/hi2";
import styled from "styled-components";

import { useSettings } from "../../../context/SettingsContext";
import { Block, Column, Columns } from "../../../desktop/Board";
import { desk } from "../../../desktop/pane";
import { useCategories } from "../../../hooks/Budgets/useBudgets";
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
import { formatMoney } from "../../../utils/helpers";
import { hideTip } from "../Overview/hiddenTips";
import { dayName, toDate } from "../Overview/serverTips";

// Підсумок тижня: куди пішло, що вийшло краще й що попереду. Хвалимо лише за те,
// що видно з цифр, а за витрати не дорікаємо.

const Hero = styled.div`
  display: flex;
  align-items: flex-end;
  gap: 8px;
  padding: 0 12px 0 20px;
  border-radius: var(--m-radius-card);
  background: var(--m-brand);
  color: var(--m-on-brand);
  overflow: hidden;

  [data-hasyk] {
    margin: 12px 0 -2px;
    translate: none !important;
  }

  ${desk} {
    padding: 0 32px 0 24px;
    border-radius: 16px;
  }
`;

const HeroWords = styled.div`
  flex: 1;
  align-self: center;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 20px 0;
  font-size: 15px;
  line-height: 1.4;
  color: var(--m-on-brand-2);
  font-variant-numeric: tabular-nums;

  strong {
    font-size: clamp(30px, 9.6vw, 40px);
    line-height: 1.1;
    font-weight: 650;
    letter-spacing: -0.03em;
    font-variant-numeric: normal;
    color: var(--m-on-brand);
    overflow-wrap: anywhere;
  }

  small {
    font-size: 0.6em;
  }

  ${desk} {
    strong {
      font-size: 38px;
    }
  }
`;

const Share = styled.span`
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 4px;
`;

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

function useMoney() {
  const { language } = useSettings();
  return (minor: number, currency: string) => formatMoney(minor, currency, language, false);
}

function WeekHero({ week }: { week: HasykWeek }) {
  const money = useMoney();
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

function useCategoryTile() {
  const categories = useCategories();
  return (id: string) => {
    const c = categories.find((x) => x.id === id);
    return <Tile iconName={c?.icon} color={c?.color} />;
  };
}

function Spent({ week }: { week: HasykWeek }) {
  const money = useMoney();
  const tile = useCategoryTile();
  const period = `period=custom&from=${week.from}&to=${week.to}`;
  if (week.top.length === 0) return null;
  return (
    <Section title="Куди пішло найбільше" action={<SectionAction to={`/statistics?${period}`}>Усе</SectionAction>}>
      <Group>
        {week.top.map((c) => (
          <Row
            key={c.id || c.name}
            to={c.id ? `/statistics/category/${c.id}?${period}` : undefined}
            leading={tile(c.id)}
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
  const money = useMoney();
  const { better, saved, budgets_ok: ok, budgets_total: total } = week;
  const rows = [
    ...saved.map((s, i) => (
      <Row
        key={`${s.goal_id}-${i}`}
        to={`/goals/${s.goal_id}`}
        leading={<Tile icon={<HiOutlineFlag size={20} />} tint="green" />}
        title={`Відклали на «${s.name}»`}
        trailing={<Amount $tone="income">+{money(s.amount, s.currency)}</Amount>}
      />
    )),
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
  const money = useMoney();
  const { lines, total, from, to } = week.ahead;
  return (
    <Section title={`Попереду, ${spanText(from, to)}`} action={<SectionAction to="/payments">Платежі</SectionAction>}>
      {lines.length > 0 ? (
        <Group>
          {lines.map((l, i) => (
            <Row
              key={i}
              leading={<Tile icon={<HiOutlineCalendarDays size={20} />} tint="gray" />}
              title={l.title}
              subtitle={format(toDate(l.date), "EEEE, d MMMM", { locale: uk })}
              trailing={l.amount > 0 && <Amount>{money(l.amount, week.currency)}</Amount>}
            />
          ))}
          {lines.length > 1 && total > 0 && <Row title="Разом" trailing={<Amount>{money(total, week.currency)}</Amount>} />}
        </Group>
      ) : (
        <Footnote>Регулярних платежів на ці дні немає.</Footnote>
      )}
    </Section>
  );
}
