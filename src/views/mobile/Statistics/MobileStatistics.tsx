import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { HiOutlineArrowDownTray } from "react-icons/hi2";
import { format } from "date-fns";

import { getCategoriesApi } from "../../../services/apiCategories";
import { getCounterpartiesApi } from "../../../services/apiCounterparties";
import { statsService } from "../../../services/apiStats";
import { setMoneyScope, useMoneyScope } from "../../../hooks/useMoneyScope";
import { useIsMobile } from "../../../hooks/useIsMobile";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { Amount, Group, Row } from "../../../mobile/ui/Group";
import { Empty } from "../../../mobile/ui/Empty";
import { ScreenState } from "../../../mobile/ui/Loader";
import { NavBar, NavButton } from "../../../mobile/ui/NavBar";
import { Body, MoneyText, Page } from "../../../mobile/ui/Page";
import { LargeTitle } from "../../../mobile/ui/Screen";
import { ScopeSwitch } from "../../../mobile/ui/ScopeSwitch";
import { Segmented } from "../../../mobile/ui/Segmented";
import { Tile } from "../../../mobile/ui/Tile";
import { useUrlState } from "../../../mobile/useUrlState";
import { Block, Column, Columns } from "../../../desktop/Board";
import { QuietButton } from "../../../desktop/QuietButton";
import { LargestList, SpanSheet } from "./LargestList";
import { NetView } from "./NetView";
import { Breakdown, ChartHead, Controls, Figure, HeadActions, Legend, MoreLabel, Summary, Total } from "./parts";
import { ShareRing } from "./ShareRing";
import { StatFilterBar } from "./StatFilterBar";
import { PaceChart, TrendChart } from "./TrendChart";
import {
  PEOPLE_TAB,
  PER,
  REST,
  STAT_TABS,
  buildRows,
  donutSlices,
  groupByParent,
  percentLabel,
  pointLabel,
  trendPoints,
  type StatRow,
  type StatTab,
  type TrendPoint,
} from "./statistics";
import { useStatFilters } from "./useStatFilters";

// Статистика: куди йдуть гроші, звідки приходять і що лишається. Будь-який рядок
// веде глибше: група — у підкатегорії й операції, місяць — у витрати місяця.

/** Скільки рядків показуємо одразу; решта — за кнопкою. */
const TOP_ROWS = 8;

type Flow = "expense" | "income" | "net";
const FLOWS: readonly Flow[] = ["expense", "income", "net"];
const VIEWS = ["bars", "pace"] as const;
const TABS: StatTab[] = [...STAT_TABS.map((t) => t.value), PEOPLE_TAB.value];

export default function MobileStatistics() {
  usePageTitle("Статистика");
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const filters = useStatFilters();
  const { range, accounts, accountIds, setAccountIds, filter, scopeKey, compare, owner, currency, language, money } = filters;
  const { canSwitch } = useMoneyScope();

  const [view, setFlow] = useUrlState<Flow>("flow", "expense", FLOWS);
  // «Підсумок» має власні запити; решта екрана тоді лишається на витратах.
  const isNet = view === "net";
  const flow = isNet ? "expense" : view;
  const [tabParam, setTab] = useUrlState<StatTab>("by", "category", TABS);
  // Коли показано одну людину, ділити за людьми нема чого.
  const byPeople = canSwitch && !owner;
  const tabs = byPeople ? [...STAT_TABS, PEOPLE_TAB] : STAT_TABS;
  const tab = tabParam === "person" && !byPeople ? "category" : tabParam;
  const [chart, setChart] = useUrlState<"bars" | "pace">("chart", "bars", VIEWS);

  const [allRows, setAllRows] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const [span, setSpan] = useState<TrendPoint | null>(null);

  const { data: categories = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: getCategoriesApi,
    staleTime: 5 * 60 * 1000,
  });
  const { data: counterparties = [] } = useQuery({
    queryKey: ["counterparties"],
    queryFn: getCounterpartiesApi,
    staleTime: 5 * 60 * 1000,
  });

  const { data: topData, isLoading: topLoading } = useQuery({
    queryKey: ["stats", "mobile-top", flow, tab, range.from, range.to, ...scopeKey],
    queryFn: () => statsService.getTopStats(flow, tab, filter, 0),
    placeholderData: (prev) => prev,
    enabled: !isNet,
  });
  const { data: trendData, isLoading: trendLoading } = useQuery({
    queryKey: ["stats", "mobile-trend", flow, range.from, range.to, ...scopeKey],
    queryFn: () => statsService.getTrend(flow, filter),
    placeholderData: (prev) => prev,
    enabled: !isNet,
  });

  const before = compare?.range ?? { from: 0, to: 0 };
  const { data: beforeTrend } = useQuery({
    queryKey: ["stats", "mobile-trend", flow, before.from, before.to, ...scopeKey],
    queryFn: () => statsService.getTrend(flow, { ...filter, ...before }),
    enabled: !!compare && !isNet,
  });
  const { data: beforeTop } = useQuery({
    queryKey: ["stats", "mobile-top", flow, tab, before.from, before.to, ...scopeKey],
    queryFn: () => statsService.getTopStats(flow, tab, { ...filter, ...before }, 0),
    enabled: !!compare && !isNet,
  });

  // Категорії показуємо групами; підкатегорії — на сторінці групи.
  const grouped = tab === "category" ? categories : undefined;
  const top = useMemo(() => (grouped ? groupByParent(topData ?? [], grouped) : (topData ?? [])), [topData, grouped]);
  const wasTop = useMemo(
    () => beforeTop && (grouped ? groupByParent(beforeTop, grouped) : beforeTop),
    [beforeTop, grouped],
  );
  const trend = useMemo(() => trendData ?? [], [trendData]);

  const { rows, total } = useMemo(
    () => buildRows(tab, top, categories, counterparties),
    [tab, top, categories, counterparties],
  );
  const { points, unit } = useMemo(() => trendPoints(trend, range), [trend, range]);
  const beforePoints = useMemo(
    () => (compare ? trendPoints(beforeTrend ?? [], compare.range).points : []),
    [beforeTrend, compare],
  );
  const slices = useMemo(() => donutSlices(rows), [rows]);

  // Підсумок періоду береться з динаміки — вона містить усі операції без обмеження списку.
  const periodTotal = trend.reduce((sum, t) => sum + t.total, 0);
  const flowLabel = flow === "expense" ? "Витрати" : "Доходи";
  const color = flow === "expense" ? "var(--m-chart-expense)" : "var(--m-chart-income)";
  const beforeTotal = compare ? (beforeTrend ?? []).reduce((sum, t) => sum + t.total, 0) : 0;
  const peak = points.reduce((best, p) => (p.total > best.total ? p : best), points[0] ?? { date: 0, end: 0, total: 0 });
  // Наростання порівнює день у день, тож має сенс лише для денного графіка.
  const canPace = unit === "day" && points.length > 2 && beforeTotal > 0;
  const pace = canPace && chart === "pace";
  const shownRows = allRows ? rows : rows.slice(0, TOP_ROWS);

  const loading = (topLoading || trendLoading) && top.length === 0 && trend.length === 0;

  const openExport = () =>
    navigate("/settings/export", {
      state: {
        export: {
          initialFrom: range.from,
          initialTo: range.to,
          initialAccountIds: accountIds.length || !owner ? accountIds : accounts.filter((a) => a.user_id === owner).map((a) => a.id),
          initialTab: "stats",
        },
      },
    });

  // На ПК стрічка операцій має ті самі фільтри: з графіка видно, з чого сума.
  const operations = (span: { from: number; to: number }) => {
    const params = new URLSearchParams({ filter: flow });
    if (span.from > 0) {
      params.set("period", "custom");
      params.set("from", format(span.from, "yyyy-MM-dd"));
      params.set("to", format(span.to, "yyyy-MM-dd"));
    }
    if (accountIds.length) params.set("account", accountIds.join(","));
    return `/transactions?${params}`;
  };

  const scopeSwitch = <ScopeSwitch onSwitch={() => accountIds.length && setAccountIds([])} />;
  const controls = (
    <Controls data-toolbar="">
      <Segmented
        label="Що показати"
        value={view}
        onChange={setFlow}
        options={[
          { value: "expense", label: "Витрати" },
          { value: "income", label: "Доходи" },
          { value: "net", label: "Підсумок" },
        ]}
      />

      <StatFilterBar filters={filters} />
    </Controls>
  );
  const difference = periodTotal - beforeTotal;
  const legend = (
    <Legend>
      {points.length > 2 ? (
        <>
          <span>
            <i data-dashed="" />У середньому {money(periodTotal / points.length)} {PER[unit]}
          </span>
          <span>
            Найбільше {money(peak.total)}, {pointLabel(peak, unit)}
          </span>
        </>
      ) : (
        <span>{unit === "day" ? "По днях" : "По місяцях"}</span>
      )}
    </Legend>
  );
  const figure = (
    <Figure>
      <Summary>
        <Total>
          <MoneyText value={money(periodTotal)} />
        </Total>
        {compare && beforeTotal > 0 && (
          <p>
            {Math.abs(difference) < 100 ? (
              <>Стільки ж, як {compare.than}</>
            ) : (
              <>
                На <strong>{money(Math.abs(difference))}</strong> {difference > 0 ? "більше" : "менше"}, ніж {compare.than}
              </>
            )}
          </p>
        )}
      </Summary>
      <ChartHead>
        {pace ? (
          <Legend>
            <span>
              <i style={{ color }} />
              Цей період
            </span>
            <span>
              <i data-dashed="" style={{ color: "var(--m-chart-before)" }} />
              {compare!.name}
            </span>
          </Legend>
        ) : (
          !isMobile && legend
        )}
        {canPace && (
          <Segmented
            label="Вигляд графіка"
            value={chart}
            onChange={setChart}
            options={[
              { value: "bars", label: "По днях" },
              { value: "pace", label: "Наростання" },
            ]}
          />
        )}
      </ChartHead>
      {pace ? (
        <PaceChart
          points={points}
          before={beforePoints}
          beforeName={compare!.name}
          color={color}
          currency={currency}
          language={language}
          height={isMobile ? 200 : 300}
        />
      ) : (
        <TrendChart
          points={points}
          unit={unit}
          idle={points.length > 2 ? legend : undefined}
          color={color}
          currency={currency}
          language={language}
          height={isMobile ? 200 : 300}
          onPick={(p) =>
            // Крайній тиждень чи місяць може виходити за межі періоду.
            isMobile
              ? setSpan({ ...p, date: Math.max(p.date, range.from), end: Math.min(p.end, range.to) })
              : navigate(operations({ from: p.date, to: p.end }))
          }
        />
      )}
    </Figure>
  );
  const change = (row: StatRow) => {
    if (!compare || !wasTop) return "";
    const was = wasTop.find((t) => (row.id ? t.id === row.id : t.name === row.name))?.total ?? 0;
    const diff = row.total - was;
    if (!was || Math.abs(diff) < 100) return "";
    return `, на ${money(Math.abs(diff))} ${diff > 0 ? "більше" : "менше"}`;
  };
  // Рядок під курсором виділяє свій відрізок кільця; дрібні разом — «Решту».
  const highlight = (e: React.MouseEvent<HTMLDivElement>) => {
    const line = (e.target as HTMLElement).closest("[data-row]");
    const row = line && shownRows[[...e.currentTarget.querySelectorAll("[data-row]")].indexOf(line)];
    setActive(row ? (slices.some((x) => x.key === row.key) ? row.key : REST) : null);
  };
  const rowLink = (row: StatRow) =>
    row.id && tab !== "person" ? filters.link(`/statistics/${tab}/${row.id}`, { by: null, chart: null }) : undefined;
  // Рядок людини перемикає весь екран на її гроші.
  const openPerson = (row: StatRow) => {
    setMoneyScope(row.id!);
    if (accountIds.length) setAccountIds([]);
  };
  const breakdown = (
    <>
      <Segmented label="Розріз" value={tab} onChange={setTab} options={tabs} />

      {rows.length === 0 ? (
        <Empty>
          {tab === "counterparty"
            ? "Операції без контрагента не потрапляють у цей розріз."
            : tab === "tag"
              ? "Серед операцій немає позначених тегами."
              : "Немає даних за цей період."}
        </Empty>
      ) : (
        <Breakdown>
          <ShareRing slices={slices} title={flowLabel} total={total} money={money} active={active} onActive={setActive} />
          <Group onMouseOver={highlight} onMouseLeave={() => setActive(null)}>
            {shownRows.map((row) => (
              <Row
                key={row.key}
                to={rowLink(row)}
                onClick={tab === "person" && row.id ? () => openPerson(row) : undefined}
                leading={<Tile iconName={row.iconName} logo={row.logo} color={row.color} />}
                title={row.name}
                subtitle={`${percentLabel(row.percent)}${change(row)}`}
                trailing={<Amount>{money(row.total)}</Amount>}
                chevron={!!row.id}
              />
            ))}
            {rows.length > TOP_ROWS && (
              <Row
                onClick={() => setAllRows((v) => !v)}
                title={
                  <MoreLabel>
                    {allRows ? "Згорнути" : `Показати всі ${rows.length}`}
                  </MoreLabel>
                }
              />
            )}
          </Group>
        </Breakdown>
      )}
    </>
  );
  const state = loading ? (
    <ScreenState loading />
  ) : trend.length === 0 && rows.length === 0 ? (
    <Empty pose="statystyka" title={`За цей період немає ${flow === "expense" ? "витрат" : "доходів"}`}>Змініть період чи рахунки.</Empty>
  ) : null;

  const largest = (
    <>
      <LargestList flow={flow} filters={filters} categories={categories} />
      {flow === "expense" && (
        <Group>
          <Row to="/week" title="Підсумок тижня" chevron />
          <Row to="/month" title="Підсумок місяця" chevron />
          <Row to="/year" title="Підсумок року" chevron />
          <Row to="/forecast" title="Прогноз залишку" chevron />
          <Row to="/prices" title="Моя інфляція" chevron />
        </Group>
      )}
    </>
  );

  const phone = (content: React.ReactNode) => (
    <>
      <NavBar
        backLabel="Ще"
        onBack={() => navigate("/more")}
        trailing={
          <NavButton type="button" aria-label="Експорт" onClick={openExport}>
            <HiOutlineArrowDownTray size={22} />
          </NavButton>
        }
      />
      <Body>
        <LargeTitle title="Статистика" trailing={scopeSwitch} />
        {controls}
        {content}
      </Body>
    </>
  );
  const board = (main: React.ReactNode, side: React.ReactNode, below?: React.ReactNode) => (
    <Columns>
      {/* Без даних правого блока немає: тоді лівий на всю ширину, як в інших розділах. */}
      <Column style={side ? undefined : { gridColumn: "1 / -1" }}>
        <Block>
          <LargeTitle
            title="Статистика"
            trailing={
              <HeadActions>
                {scopeSwitch}
                <QuietButton onClick={openExport}>
                  <HiOutlineArrowDownTray size={17} aria-hidden="true" />
                  Експорт
                </QuietButton>
              </HeadActions>
            }
          />
          {controls}
          {main}
        </Block>
        {below && <Block>{below}</Block>}
      </Column>
      {side && <Block>{side}</Block>}
    </Columns>
  );

  if (isNet)
    return (
      <Page>
        <NetView
          filters={filters}
          layout={(main, months) =>
            isMobile
              ? phone(
                  <>
                    {main}
                    {months}
                  </>,
                )
              : board(main, months)
          }
        />
      </Page>
    );

  return (
    <Page>
      {isMobile
        ? phone(
            state ?? (
              <>
                {figure}
                {breakdown}
                {largest}
                <SpanSheet point={span} unit={unit} onClose={() => setSpan(null)} flow={flow} filters={filters} categories={categories} />
              </>
            ),
          )
        : board(state ?? figure, !state && breakdown, !state && largest)}
    </Page>
  );
}
