import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { endOfMonth, format } from "date-fns";
import { HiChevronLeft } from "react-icons/hi2";

import { useIsMobile } from "../../../hooks/useIsMobile";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { getCategoriesApi } from "../../../services/apiCategories";
import { getCounterpartiesApi } from "../../../services/apiCounterparties";
import { statsService, type StatsSlice, type TopStat } from "../../../services/apiStats";
import { getTagsApi } from "../../../services/apiTags";
import type { Category } from "../../../types";
import { Block, Column, Columns } from "../../../desktop/Board";
import { QuietButton } from "../../../desktop/QuietButton";
import { categoryLabel } from "../../../mobile/categoryLabel";
import { Empty } from "../../../mobile/ui/Empty";
import { Amount, Group, Row, Section, SectionAction } from "../../../mobile/ui/Group";
import { NavBar } from "../../../mobile/ui/NavBar";
import { Body, DetailHero, Page, ProgressBar } from "../../../mobile/ui/Page";
import { ScopeSwitch } from "../../../mobile/ui/ScopeSwitch";
import { Tile } from "../../../mobile/ui/Tile";
import { useUrlState } from "../../../mobile/useUrlState";
import { categoryBranch } from "../Budgets/budgets";
import { LargestList, SpanSheet } from "./LargestList";
import { Figure, Legend, Share, TopRow } from "./parts";
import { StatFilterBar } from "./StatFilterBar";
import { buildRows, lastYear, monthPoints, monthRange, monthTitle, percentLabel, type StatRow, type TrendPoint } from "./statistics";
import { TrendChart } from "./TrendChart";
import { useStatFilters } from "./useStatFilters";

// Одна категорія, контрагент або тег: скільки за період, як змінюється по
// місяцях, з яких підкатегорій складається і які операції найбільші.

type Kind = "category" | "counterparty" | "tag";
const FLOWS = ["expense", "income"] as const;

export default function MobileStatDetail() {
  const { by = "category", id = "" } = useParams();
  const kind = by as Kind;
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const filters = useStatFilters();
  const { range, filter, scopeKey, compare, setCustom, currency, language, money, link } = filters;
  const [span, setSpan] = useState<TrendPoint | null>(null);
  const [flow] = useUrlState<"expense" | "income">("flow", "expense", FLOWS);
  const year = useMemo(() => lastYear(), []);

  const { data: categories = [], isSuccess: categoriesReady } = useQuery({ queryKey: ["categories"], queryFn: getCategoriesApi });
  const { data: counterparties = [] } = useQuery({ queryKey: ["counterparties"], queryFn: getCounterpartiesApi });
  const { data: tags = [] } = useQuery({ queryKey: ["tags"], queryFn: getTagsApi, enabled: kind === "tag" });

  const category = categories.find((c) => c.id === id);
  const counterparty = counterparties.find((c) => c.id === id);
  const tag = tags.find((t) => t.id === id);
  const title =
    (kind === "category" ? categoryLabel(categories, id) : kind === "counterparty" ? counterparty?.name : tag?.name) ?? "Статистика";
  usePageTitle(title);

  const branch = useMemo(() => (kind === "category" ? categoryBranch(categories as Category[], id) : [id]), [kind, categories, id]);
  const slice: StatsSlice = kind === "category" ? { categoryIds: branch } : kind === "counterparty" ? { counterpartyId: id } : { tagId: id };
  const ready = kind !== "category" || categoriesReady;

  const top = (span: { from: number; to: number } | undefined) => ({
    // Ті самі запити, що й на головному екрані статистики: з нього все вже завантажено.
    queryKey: ["stats", "mobile-top", flow, kind, span?.from ?? 0, span?.to ?? 0, ...scopeKey],
    queryFn: () => statsService.getTopStats(flow, kind, { ...filter, ...span }, 0),
    enabled: !!span,
  });
  const { data: now } = useQuery({ ...top(range), placeholderData: (prev) => prev });
  const { data: was } = useQuery(top(compare?.range));
  const { data: trend = [] } = useQuery({
    queryKey: ["stats", "months", flow, year.from, ...scopeKey, slice],
    queryFn: () => statsService.getTrend(flow, { ...filter, ...year }, { slice, byMonth: true }),
    enabled: ready,
  });

  const mine = (rows: TopStat[] | undefined) => (rows ?? []).filter((r) => r.id && branch.includes(r.id));
  const sum = (rows: TopStat[] | undefined) => (rows ?? []).reduce((acc, r) => acc + r.total, 0);
  const total = sum(mine(now));
  const all = sum(now);
  const before = sum(mine(was));
  const difference = total - before;

  const points = useMemo(() => {
    const { months, totals } = monthPoints(trend);
    return months.map((date, i) => ({ date, end: endOfMonth(date).getTime(), total: totals[0][i] }));
  }, [trend]);
  const done = points.slice(0, -1);
  const average = done.reduce((acc, p) => acc + p.total, 0) / (done.length || 1);
  const peak = points.reduce((best, p) => (p.total > best.total ? p : best), points[0]);

  // Гроші, записані прямо на групу, без підкатегорії, — теж її частина.
  const children = buildRows("category", mine(now), categories as Category[], []).rows;
  const withChildren = kind === "category" && branch.length > 1 && children.length > 0 && !(children.length === 1 && children[0].id === id);
  const childName = (row: StatRow) => (row.id === id ? "Без підкатегорії" : (categories.find((c) => c.id === row.id)?.name ?? row.name));

  const share = all > 0 && total > 0 ? `${percentLabel((total / all) * 100)} усіх ${flow === "expense" ? "витрат" : "доходів"}` : "";
  const change =
    compare && before > 0 && now
      ? Math.abs(difference) < 100
        ? `стільки ж, як ${compare.than}`
        : `на ${money(Math.abs(difference))} ${difference > 0 ? "більше" : "менше"}, ніж ${compare.than}`
      : "";
  const note = [share, change].filter(Boolean).join(", ");

  const color = flow === "expense" ? "var(--m-chart-expense)" : "var(--m-chart-income)";
  const back = () => navigate(link("/statistics", { by: kind === "category" ? null : kind }));
  const hero = (
    <DetailHero
      tile={
        <Tile
          size={48}
          iconName={kind === "category" ? category?.icon : kind === "counterparty" ? counterparty?.icon || "HiBuildingStorefront" : "HiHashtag"}
          logo={kind === "counterparty" ? counterparty?.logo : undefined}
          color={kind === "category" ? category?.color : kind === "tag" ? tag?.color : undefined}
        />
      }
      title={title}
      meta={flow === "expense" ? "Витрачено за період" : "Отримано за період"}
      amount={now ? money(total) : "…"}
      note={note ? note.charAt(0).toUpperCase() + note.slice(1) : undefined}
    />
  );
  const bar = <StatFilterBar filters={filters} />;
  const legend = peak && (
    <Legend>
      <span>
        <i data-dashed="" />У середньому {money(average)} на місяць
      </span>
      <span>
        Найбільше {money(peak.total)}, {monthTitle(peak.date).toLowerCase()}
      </span>
    </Legend>
  );
  const chart = points.length > 1 && (
    <Section title="По місяцях">
      <Figure>
        {!isMobile && legend}
        <TrendChart
          points={points}
          unit="month"
          average={average}
          idle={legend}
          color={color}
          currency={currency}
          language={language}
          height={isMobile ? 190 : 260}
          // На ПК місяць стає періодом, на телефоні його операції відкриваються поверх.
          onPick={(p) => (isMobile ? setSpan(p) : setCustom(monthRange(p.date)))}
        />
      </Figure>
    </Section>
  );
  const parts = withChildren && (
    <Section title="Підкатегорії">
      <Group>
        {children.map((row) => (
          <Row
            key={row.key}
            to={row.id !== id ? link(`/statistics/category/${row.id}`) : undefined}
            leading={<Tile iconName={row.iconName} color={row.color} />}
            title={childName(row)}
            subtitle={
              <Share>
                {percentLabel(row.percent)}
                <ProgressBar pct={row.percent} color={color} height={4} />
              </Share>
            }
            trailing={<Amount>{money(row.total)}</Amount>}
            chevron={row.id !== id}
          />
        ))}
      </Group>
    </Section>
  );
  // На ПК стрічка операцій має ті самі фільтри: там їх можна шукати й змінювати.
  const inOperations = new URLSearchParams({ filter: flow, [kind === "category" ? "category" : "cp"]: id });
  if (range.from > 0) {
    inOperations.set("period", "custom");
    inOperations.set("from", format(range.from, "yyyy-MM-dd"));
    inOperations.set("to", format(range.to, "yyyy-MM-dd"));
  }
  if (filters.accountIds.length) inOperations.set("account", filters.accountIds.join(","));
  const largest =
    ready && total > 0 ? (
      <LargestList
        flow={flow}
        filters={filters}
        categories={categories as Category[]}
        slice={slice}
        shown={10}
        action={!isMobile && kind !== "tag" ? <SectionAction to={`/transactions?${inOperations}`}>Відкрити в операціях</SectionAction> : undefined}
      />
    ) : now ? (
      <Empty pose="poshuk" title="За цей період операцій немає">Змініть період або оберіть місяць на графіку.</Empty>
    ) : null;

  if (isMobile)
    return (
      <Page>
        <NavBar backLabel="Статистика" onBack={back} trailing={<ScopeSwitch onSwitch={() => filters.accountIds.length && filters.setAccountIds([])} />} />
        <Body>
          {hero}
          {bar}
          {chart}
          {parts}
          {largest}
          <SpanSheet point={span} unit="month" onClose={() => setSpan(null)} flow={flow} filters={filters} categories={categories as Category[]} slice={slice} />
        </Body>
      </Page>
    );
  return (
    <Page>
      <Columns>
        <Column>
          <Block>
            <TopRow>
              <QuietButton onClick={back}>
                <HiChevronLeft size={17} aria-hidden="true" />
                Статистика
              </QuietButton>
              <ScopeSwitch onSwitch={() => filters.accountIds.length && filters.setAccountIds([])} />
            </TopRow>
            {hero}
            {bar}
            {chart}
          </Block>
          {parts && <Block>{largest}</Block>}
        </Column>
        <Block>{parts || largest}</Block>
      </Columns>
    </Page>
  );
}
