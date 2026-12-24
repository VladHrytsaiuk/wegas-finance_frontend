import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { HiChevronDown, HiOutlineArrowDownTray } from "react-icons/hi2";
import { format } from "date-fns";
import styled from "styled-components";

import { getAccountsApi } from "../../../services/apiAccounts";
import { getCategoriesApi } from "../../../services/apiCategories";
import { getCounterpartiesApi } from "../../../services/apiCounterparties";
import { statsService } from "../../../services/apiStats";
import { getUsersApi } from "../../../services/apiUsers";
import { useSettings } from "../../../context/SettingsContext";
import { useMoneyScope } from "../../../hooks/useMoneyScope";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { useUserRole } from "../../../hooks/useUserRole";
import { formatMoney } from "../../../utils/helpers";
import { Amount, Group, Row } from "../../../mobile/ui/Group";
import { ScreenState } from "../../../mobile/ui/Loader";
import { NavBar, NavButton } from "../../../mobile/ui/NavBar";
import { LargeTitle } from "../../../mobile/ui/Screen";
import { ScopeSwitch } from "../../../mobile/ui/ScopeSwitch";
import { Segmented } from "../../../mobile/ui/Segmented";
import { Tile } from "../../../mobile/ui/Tile";
import { Block, Columns } from "../../../desktop/Board";
import { PeriodPicker } from "../../../desktop/PeriodPicker";
import { QuietButton } from "../../../desktop/QuietButton";
import { desk } from "../../../desktop/pane";
import { usePeriodParam } from "../../../desktop/usePeriodParam";
import { useIsMobile } from "../../../hooks/useIsMobile";
import { AccountsFilterSheet } from "./AccountsFilterSheet";
import { PeriodSheet } from "./PeriodSheet";
import { ShareRing } from "./ShareRing";
import { PaceChart, TrendChart } from "./TrendChart";
import {
  PER,
  REST,
  STAT_TABS,
  buildRows,
  comparisonFor,
  donutSlices,
  percentLabel,
  periodLabel,
  pointLabel,
  trendPoints,
  type StatRow,
  type StatTab,
} from "./statistics";
import { plural } from "../../../mobile/plural";
import { Chip } from "../../../mobile/ui/Chips";
import { Body, MoneyText, Page } from "../../../mobile/ui/Page";
import { useUrlState } from "../../../mobile/useUrlState";
import { Empty } from "../../../mobile/ui/Empty";

// Статистика: де йдуть гроші й звідки приходять — динаміка, категорії,
// контрагенти й теги за обраний період та рахунки.

const Controls = styled.div`
  display: contents;

  ${desk} {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
  }
`;

const Filters = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: -16px;

  ${desk} {
    margin-top: 0;
    align-items: center;
  }
`;

const FilterButton = styled(Chip)`
  max-width: 100%;
  min-width: 0;

  ${desk} {
    height: 36px;
  }

  span {
    overflow: hidden;
    text-overflow: ellipsis;
  }
`;

const HeadActions = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

const Figure = styled.div`
  display: flex;
  flex-direction: column;
  gap: 20px;
`;

const Total = styled.p`
  margin: 0;
  font-size: 44px;
  line-height: 1.05;
  font-weight: 650;
  letter-spacing: -0.035em;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;

  small {
    font-size: 0.56em;
    color: var(--m-label-2);
  }
`;

const Breakdown = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
`;

const Summary = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;

  p:not(:first-child) {
    margin: 0;
    font-size: 15px;
    line-height: 1.4;
    color: var(--m-label-2);
    font-variant-numeric: tabular-nums;
    text-wrap: pretty;
  }

  strong {
    font-weight: 600;
    color: var(--m-label);
  }
`;

const ChartHead = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 20px;
`;

const Legend = styled.p`
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  margin: 0;
  font-size: 13px;
  color: var(--m-label-2);
  font-variant-numeric: tabular-nums;

  span {
    display: inline-flex;
    align-items: center;
    gap: 7px;
  }

  i {
    width: 16px;
    border-top: 2px solid currentColor;
  }

  i[data-dashed] {
    border-top-style: dashed;
  }
`;

const MoreLabel = styled.span`
  color: var(--m-accent);
`;

/** Скільки рядків показуємо одразу; решта — за кнопкою. */
const TOP_ROWS = 8;

const FLOWS = ["expense", "income"] as const;
const VIEWS = ["bars", "pace"] as const;
const TABS = STAT_TABS.map((t) => t.value);

export default function MobileStatistics() {
  usePageTitle("Статистика");
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const { currency, language } = useSettings();
  const { user } = useUserRole();

  // Усі фільтри — в адресі: повернення з експорту не скидає вибране.
  const [flow, setFlow] = useUrlState<"expense" | "income">("flow", "expense", FLOWS);
  const [tab, setTab] = useUrlState<StatTab>("by", "category", TABS);
  const { period, setPeriod, custom, setCustom, range } = usePeriodParam("30d");
  const [accountsParam, setAccountsParam] = useUrlState<string>("accounts", "");
  const accountIds = useMemo(
    () => (accountsParam ? accountsParam.split(",") : []),
    [accountsParam],
  );
  const setAccountIds = (ids: string[]) => setAccountsParam(ids.join(","));

  const [view, setView] = useUrlState<"bars" | "pace">("chart", "bars", VIEWS);

  const [allRows, setAllRows] = useState(false);
  const [active, setActive] = useState<string | null>(null);
  const [periodOpen, setPeriodOpen] = useState(false);
  const [accountsOpen, setAccountsOpen] = useState(false);

  const { owner } = useMoneyScope();
  const filter = { from: range.from, to: range.to, accountIds, currency, owner };
  const idsKey = accountIds.join(",");

  const { data: accounts = [] } = useQuery({ queryKey: ["accounts"], queryFn: getAccountsApi });
  const { data: users = [] } = useQuery({ queryKey: ["users"], queryFn: getUsersApi });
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
    queryKey: ["stats", "mobile-top", flow, tab, range.from, range.to, idsKey, owner ?? "", currency],
    queryFn: () => statsService.getTopStats(flow, tab, filter, 0),
    placeholderData: (prev) => prev,
  });
  const { data: trendData, isLoading: trendLoading } = useQuery({
    queryKey: ["stats", "mobile-trend", flow, range.from, range.to, idsKey, owner ?? "", currency],
    queryFn: () => statsService.getTrend(flow, filter),
    placeholderData: (prev) => prev,
  });

  // Той самий відрізок раніше: з ним порівнюємо підсумок, графік і кожен рядок.
  const compare = useMemo(() => comparisonFor(period, range), [period, range]);
  const before = compare?.range ?? { from: 0, to: 0 };
  const { data: beforeTrend } = useQuery({
    queryKey: ["stats", "mobile-trend", flow, before.from, before.to, idsKey, owner ?? "", currency],
    queryFn: () => statsService.getTrend(flow, { ...filter, ...before }),
    enabled: !!compare,
  });
  const { data: beforeTop } = useQuery({
    queryKey: ["stats", "mobile-top", flow, tab, before.from, before.to, idsKey, owner ?? "", currency],
    queryFn: () => statsService.getTopStats(flow, tab, { ...filter, ...before }, 0),
    enabled: !!compare,
  });

  // Бекенд міг віддати null для порожнього періоду.
  const top = useMemo(() => topData ?? [], [topData]);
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
  const money = (minor: number) => formatMoney(minor, currency, language, false);
  const flowLabel = flow === "expense" ? "Витрати" : "Доходи";
  const color = flow === "expense" ? "var(--m-chart-expense)" : "var(--m-chart-income)";
  const beforeTotal = compare ? (beforeTrend ?? []).reduce((sum, t) => sum + t.total, 0) : 0;
  const peak = points.reduce((best, p) => (p.total > best.total ? p : best), points[0] ?? { date: 0, end: 0, total: 0 });
  // Наростання порівнює день у день, тож має сенс лише для денного графіка.
  const canPace = unit === "day" && points.length > 2 && beforeTotal > 0;
  const pace = canPace && view === "pace";
  const shownRows = allRows ? rows : rows.slice(0, TOP_ROWS);

  const accountsLabel =
    accountIds.length === 0
      ? "Усі рахунки"
      : accountIds.length === 1
        ? (accounts.find((a) => a.id === accountIds[0])?.name ?? "1 рахунок")
        : `${accountIds.length} ${plural(accountIds.length, "рахунок", "рахунки", "рахунків")}`;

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

  // На ПК стрічка операцій має ті самі фільтри: з графіка й рядка видно, з чого сума.
  const operations = (span: { from: number; to: number }, extra: Record<string, string> = {}) => {
    const params = new URLSearchParams({ filter: flow, ...extra });
    if (span.from > 0) {
      params.set("period", "custom");
      params.set("from", format(span.from, "yyyy-MM-dd"));
      params.set("to", format(span.to, "yyyy-MM-dd"));
    }
    if (idsKey) params.set("account", idsKey);
    return `/transactions?${params}`;
  };

  const scopeSwitch = <ScopeSwitch onSwitch={() => accountIds.length && setAccountIds([])} />;
  const controls = (
    <Controls data-toolbar="">
    <Segmented
      label="Тип операцій"
      value={flow}
      onChange={setFlow}
      options={[
        { value: "expense", label: "Витрати" },
        { value: "income", label: "Доходи" },
      ]}
    />

    <Filters>
      {isMobile ? (
        <FilterButton
          $active={false}
          aria-pressed={undefined}
          aria-label={`Період: ${periodLabel(period, range)}`}
          onClick={() => setPeriodOpen(true)}
        >
          <span>{periodLabel(period, range)}</span>
          <HiChevronDown size={14} aria-hidden="true" />
        </FilterButton>
      ) : (
        <PeriodPicker period={period} range={range} onPeriod={setPeriod} onCustom={setCustom} />
      )}
      <FilterButton
        $active={false}
        aria-pressed={undefined}
        aria-label={`Рахунки: ${accountsLabel}`}
        onClick={() => setAccountsOpen(true)}
      >
        <span>{accountsLabel}</span>
        <HiChevronDown size={14} aria-hidden="true" />
      </FilterButton>
    </Filters>
    </Controls>
  );
  const difference = periodTotal - beforeTotal;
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
        )}
        {canPace && (
          <Segmented
            label="Вигляд графіка"
            value={view}
            onChange={setView}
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
          color={color}
          currency={currency}
          language={language}
          height={isMobile ? 200 : 300}
          onPick={isMobile ? undefined : (p) => navigate(operations({ from: p.date, to: p.end }))}
        />
      )}
    </Figure>
  );
  const change = (row: StatRow) => {
    if (!compare || !beforeTop) return "";
    const was = beforeTop.find((t) => (row.id ? t.id === row.id : t.name === row.name))?.total ?? 0;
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
  const rowLink = (row: StatRow) => {
    if (isMobile || !row.id || tab === "tag") return undefined;
    return operations(range, { [tab === "category" ? "category" : "cp"]: row.id });
  };
  const breakdown = (
    <>
      <Segmented label="Розріз" value={tab} onChange={setTab} options={STAT_TABS} />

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
                leading={<Tile iconName={row.iconName} logo={row.logo} color={row.color} />}
                title={row.name}
                subtitle={`${percentLabel(row.percent)}${change(row)}`}
                trailing={<Amount>{money(row.total)}</Amount>}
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
    <ScreenState loading>Завантаження…</ScreenState>
  ) : trend.length === 0 && rows.length === 0 ? (
    <Empty>За цей період немає {flow === "expense" ? "витрат" : "доходів"}. Змініть період чи рахунки.</Empty>
  ) : null;

  return (
    <Page>
      {isMobile ? (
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
            {state ?? (
              <>
                {figure}
                {breakdown}
              </>
            )}
          </Body>
        </>
      ) : (
        <Columns>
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
            {state ?? figure}
          </Block>
          {!state && <Block>{breakdown}</Block>}
        </Columns>
      )}

      <PeriodSheet
        open={periodOpen}
        onOpenChange={setPeriodOpen}
        period={period}
        custom={custom}
        onPeriod={(key) => (key === "custom" ? setCustom(custom) : setPeriod(key))}
        onCustom={setCustom}
      />
      <AccountsFilterSheet
        open={accountsOpen}
        onOpenChange={setAccountsOpen}
        accounts={owner ? accounts.filter((a) => a.user_id === owner || accountIds.includes(a.id)) : accounts}
        users={users}
        meId={user?.id}
        value={accountIds}
        onChange={setAccountIds}
      />
    </Page>
  );
}
