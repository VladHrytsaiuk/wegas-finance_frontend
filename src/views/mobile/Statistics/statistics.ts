import {
  differenceInCalendarDays,
  eachDayOfInterval,
  eachMonthOfInterval,
  eachWeekOfInterval,
  endOfDay,
  endOfMonth,
  endOfYear,
  format,
  isSameDay,
  min,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfYear,
  subDays,
  subMonths,
  subYears,
} from "date-fns";
import { uk } from "date-fns/locale";

import type { TopStat, TrendStat } from "../../../services/apiStats";
import type { Category, Counterparty } from "../../../types";
import { categoryLabel } from "../../../mobile/categoryLabel";
import { plural } from "../../../mobile/plural";

// Логіка статистики без розмітки: періоди, точки графіка, рядки з відсотками.

export type PeriodKey =
  | "today"
  | "yesterday"
  | "7d"
  | "month"
  | "last_month"
  | "30d"
  | "year"
  | "all"
  | "custom";

export const PERIODS: { key: PeriodKey; label: string }[] = [
  { key: "today", label: "Сьогодні" },
  { key: "yesterday", label: "Вчора" },
  { key: "7d", label: "Останні 7 днів" },
  { key: "month", label: "Цей місяць" },
  { key: "last_month", label: "Минулий місяць" },
  { key: "30d", label: "Останні 30 днів" },
  { key: "year", label: "Цей рік" },
  { key: "all", label: "Весь час" },
];

export interface CustomRange {
  from: string; // yyyy-MM-dd
  to: string;
}

export interface Range {
  from: number;
  to: number;
}

const parseDay = (value: string) => new Date(`${value}T12:00:00`);

export function periodRange(key: PeriodKey, custom: CustomRange, now = new Date()): Range {
  const end = endOfDay(now).getTime();
  switch (key) {
    case "today":
      return { from: startOfDay(now).getTime(), to: end };
    case "yesterday": {
      const y = subDays(now, 1);
      return { from: startOfDay(y).getTime(), to: endOfDay(y).getTime() };
    }
    case "7d":
      return { from: startOfDay(subDays(now, 6)).getTime(), to: end };
    case "month":
      return { from: startOfMonth(now).getTime(), to: endOfMonth(now).getTime() };
    case "last_month": {
      const m = subMonths(now, 1);
      return { from: startOfMonth(m).getTime(), to: endOfMonth(m).getTime() };
    }
    case "year":
      return { from: startOfYear(now).getTime(), to: end };
    case "all":
      return { from: 0, to: end };
    case "custom": {
      const from = custom.from ? parseDay(custom.from) : subDays(now, 29);
      const to = custom.to ? parseDay(custom.to) : now;
      const [a, b] = from <= to ? [from, to] : [to, from];
      return { from: startOfDay(a).getTime(), to: endOfDay(b).getTime() };
    }
    default:
      return { from: startOfDay(subDays(now, 29)).getTime(), to: end };
  }
}

const shortDate = (d: Date) => format(d, d.getFullYear() === new Date().getFullYear() ? "d MMM" : "d MMM yyyy", { locale: uk });

export function periodLabel(key: PeriodKey, range: Range): string {
  if (key === "custom") {
    const from = new Date(range.from);
    const to = new Date(range.to);
    return from.getTime() === startOfDay(to).getTime()
      ? shortDate(from)
      : `${shortDate(from)} – ${shortDate(to)}`;
  }
  return PERIODS.find((p) => p.key === key)?.label ?? "Останні 30 днів";
}

export type TrendUnit = "day" | "week" | "month";

export const PER: Record<TrendUnit, string> = { day: "на день", week: "на тиждень", month: "на місяць" };

export interface TrendPoint {
  date: number;
  /** Останній день відрізка: для тижня й місяця. */
  end: number;
  total: number; // копійки
}

/** Стовпчиків має бути стільки, щоб кожен було видно: далі збираємо їх у тижні й місяці. */
const MAX_DAYS = 62;
const MAX_WEEKS_DAYS = 185;

/** Крапки графіка без прогалин: дні, тижні або місяці залежно від довжини періоду. */
export function trendPoints(
  data: TrendStat[],
  range: Range,
): { points: TrendPoint[]; unit: TrendUnit } {
  if (!data.length) return { points: [], unit: "day" };
  const first = parseISO(data[0].date);
  const last = parseISO(data[data.length - 1].date);
  // Початок — межа періоду (для «Всього часу» — перша операція), кінець — не пізніше сьогодні.
  const start = range.from >= new Date(2000, 0, 1).getTime() ? new Date(range.from) : first;
  const end = new Date(Math.max(Math.min(range.to, Date.now()), last.getTime()));
  if (!(start <= end)) return { points: [], unit: "day" };

  const days = differenceInCalendarDays(end, start) + 1;
  const unit: TrendUnit =
    data[0].date.length === 7 || days > MAX_WEEKS_DAYS ? "month" : days > MAX_DAYS ? "week" : "day";
  const ticks =
    unit === "month"
      ? eachMonthOfInterval({ start, end })
      : unit === "week"
        ? eachWeekOfInterval({ start, end }, { weekStartsOn: 1 })
        : eachDayOfInterval({ start, end });

  const points = ticks.map((tick, i) => ({
    date: tick.getTime(),
    end: i + 1 < ticks.length ? subDays(ticks[i + 1], 1).getTime() : end.getTime(),
    total: 0,
  }));
  for (const item of data) {
    const at = parseISO(item.date).getTime();
    // Останній відрізок, що вже почався: дати й відрізки йдуть за зростанням.
    let i = points.length - 1;
    while (i > 0 && points[i].date > at) i--;
    points[i].total += item.total;
  }
  return { points, unit };
}

export function pointLabel(point: TrendPoint, unit: TrendUnit) {
  const day = (ms: number, pattern: string) => format(new Date(ms), pattern, { locale: uk });
  if (unit === "month") return day(point.date, "LLLL yyyy");
  if (unit === "week") return `${day(point.date, "d MMM")} – ${day(point.end, "d MMM")}`;
  return day(point.date, "EEEEEE, d MMMM");
}

/** Наростаючий підсумок: скільки набралося від початку періоду до кожного дня. */
export function runningTotal(points: TrendPoint[]): number[] {
  let sum = 0;
  return points.map((p) => (sum += p.total));
}

export interface Comparison {
  range: Range;
  /** Продовження речення «на 12% менше, ніж …». */
  than: string;
  /** Назва в підписі графіка. */
  name: string;
}

/**
 * З чим порівняти період. Незавершений місяць чи рік порівнюємо з тими самими
 * днями минулого: інакше на початку місяця завжди виходило б «набагато менше».
 */
export function comparisonFor(key: PeriodKey, range: Range, now = new Date()): Comparison | undefined {
  if (key === "all") return undefined;
  const from = new Date(range.from);
  const to = new Date(Math.min(range.to, endOfDay(now).getTime()));
  if (from > to) return undefined;
  const unfinished = range.to > to.getTime() || key === "year";
  const wholeMonth =
    key === "month" || key === "last_month" || (isSameDay(from, startOfMonth(from)) && isSameDay(new Date(range.to), endOfMonth(from)));
  const wholeYear = key === "year" || (isSameDay(from, startOfYear(from)) && isSameDay(new Date(range.to), endOfYear(from)));

  if (wholeMonth) {
    const prev = subMonths(from, 1);
    const end = unfinished ? endOfDay(min([subMonths(to, 1), endOfMonth(prev)])) : endOfMonth(prev);
    const name = format(prev, "LLLL", { locale: uk });
    return {
      range: { from: prev.getTime(), to: end.getTime() },
      than: unfinished
        ? `за ${end.getDate() === 1 ? "" : "1–"}${format(end, "d MMMM", { locale: uk })}`
        : `за ${name}`,
      name: capital(name),
    };
  }
  if (wholeYear) {
    const prev = subYears(from, 1);
    const end = unfinished ? endOfDay(subYears(to, 1)) : endOfYear(prev);
    const year = format(prev, "yyyy");
    return {
      range: { from: prev.getTime(), to: end.getTime() },
      than: unfinished ? `за той самий час ${year} року` : `за ${year} рік`,
      name: `${year} рік`,
    };
  }
  const days = differenceInCalendarDays(to, from) + 1;
  return {
    range: { from: startOfDay(subDays(from, days)).getTime(), to: endOfDay(subDays(from, 1)).getTime() },
    than:
      days === 1
        ? "напередодні"
        : `за попередні ${days} ${plural(days, "день", "дні", "днів")}`,
    name: days === 1 ? "Напередодні" : `Попередні ${days} ${plural(days, "день", "дні", "днів")}`,
  };
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export type StatTab = "category" | "counterparty" | "tag" | "person";

export const STAT_TABS: { value: StatTab; label: string }[] = [
  { value: "category", label: "Категорії" },
  { value: "counterparty", label: "Контрагенти" },
  { value: "tag", label: "Теги" },
];

/** «Люди» мають сенс, лише коли показано гроші всієї родини. */
export const PEOPLE_TAB: { value: StatTab; label: string } = { value: "person", label: "Люди" };

/**
 * Підкатегорії складаємо в їхню групу: «Мʼясо» і «Молочка» — це «Продукти».
 * Інакше третина кола — безіменна «Решта», і не видно, на що йдуть гроші.
 */
export function groupByParent(top: TopStat[], categories: Category[]): TopStat[] {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const groups = new Map<string, TopStat>();
  for (const item of top) {
    let root = item.id ? byId.get(item.id) : undefined;
    for (let i = 0; root?.parent_id && byId.has(root.parent_id) && i < 5; i++) root = byId.get(root.parent_id);
    const key = root?.id ?? item.id ?? item.name;
    const group = groups.get(key);
    if (group) group.total += item.total;
    else groups.set(key, root ? { ...item, id: root.id, name: root.name, metadata: root.color } : { ...item });
  }
  return [...groups.values()].sort((a, b) => b.total - a.total);
}

/** Останні 12 місяців разом із поточним. */
export function lastYear(now = new Date()): Range {
  return { from: startOfMonth(subMonths(now, 11)).getTime(), to: endOfDay(now).getTime() };
}

/** Дванадцять місяців без тих, коли обліку ще не вели: вони занижували б середнє. */
export function monthPoints(...flows: TrendStat[][]): { months: number[]; totals: number[][] } {
  const months = eachMonthOfInterval({ start: lastYear().from, end: Date.now() });
  const totals = flows.map((flow) => {
    const byMonth = new Map(flow.map((t) => [t.date.slice(0, 7), t.total]));
    return months.map((m) => byMonth.get(format(m, "yyyy-MM")) ?? 0);
  });
  const first = months.findIndex((_, i) => totals.some((t) => t[i] !== 0));
  const from = first < 0 ? months.length : first;
  return { months: months.slice(from).map((m) => m.getTime()), totals: totals.map((t) => t.slice(from)) };
}

/** «Грудень», а для минулих років — «Грудень 2025». */
export function monthTitle(ms: number, now = new Date()) {
  const date = new Date(ms);
  return capital(format(date, date.getFullYear() === now.getFullYear() ? "LLLL" : "LLLL yyyy", { locale: uk }));
}

export const monthRange = (ms: number): CustomRange => ({
  from: format(startOfMonth(ms), "yyyy-MM-dd"),
  to: format(endOfMonth(ms), "yyyy-MM-dd"),
});

export const stringToColor = (str: string) => {
  if (!str) return "#9ca3af";
  let hash = 0;
  for (let i = 0; i < str.length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
  return `hsl(${Math.abs(hash % 360)}, 65%, 45%)`;
};

export interface StatRow {
  key: string;
  id?: string;
  name: string;
  total: number;
  percent: number;
  color: string;
  iconName?: string;
  logo?: string | null;
}

/** Рядки списку з кольором, іконкою й часткою від загальної суми. */
export function buildRows(
  tab: StatTab,
  top: TopStat[],
  categories: Category[],
  counterparties: Counterparty[],
): { rows: StatRow[]; total: number } {
  const total = top.reduce((sum, item) => sum + item.total, 0);
  const rows = top
    .filter((item) => item.total > 0)
    .map((item, index): StatRow => {
      let name = item.name;
      let color = "";
      let iconName: string | undefined;
      let logo: string | null | undefined;

      if (tab === "category") {
        const found = categories.find((c) => (item.id ? c.id === item.id : c.name === item.name));
        if (found) {
          name = categoryLabel(categories, found.id) ?? found.name;
          color = found.color;
          iconName = found.icon;
        }
        color = color || (/^#/.test(item.metadata) ? item.metadata : "");
      } else if (tab === "counterparty") {
        const found = counterparties.find((c) => (item.id ? c.id === item.id : c.name === item.name));
        const parent = found?.category ?? categories.find((c) => c.id === found?.category_id);
        color = parent?.color || "";
        iconName = found?.icon || parent?.icon || item.metadata || undefined;
        logo = found?.logo;
      } else if (tab === "person") {
        iconName = "HiUser";
      } else {
        color = /^#/.test(item.metadata) ? item.metadata : "";
        iconName = "HiHashtag";
      }

      return {
        key: item.id || `${item.name}-${index}`,
        id: item.id || undefined,
        name: name || "Без назви",
        total: item.total,
        percent: total > 0 ? (item.total / total) * 100 : 0,
        color: color || stringToColor(item.name),
        iconName,
        logo,
      };
    })
    .sort((a, b) => b.total - a.total);

  return { rows, total };
}

export const percentLabel = (percent: number) =>
  `${percent.toLocaleString("uk-UA", { maximumFractionDigits: 1, minimumFractionDigits: percent < 10 ? 1 : 0 })}%`;

export interface DonutSlice {
  key: string;
  name: string;
  color: string;
  percent: number;
  total: number;
}

export const REST = "rest";

/** Для кільця: найбільші частки окремо, решта — одним сірим відрізком. */
export function donutSlices(rows: StatRow[], max = 6): DonutSlice[] {
  // Один зайвий рядок не ховаємо в «Решту»: він сам би нею й був.
  const cut = rows.length === max + 1 ? rows.length : max;
  const head = rows.slice(0, cut).map(({ key, name, color, percent, total }) => ({ key, name, color, percent, total }));
  const tail = rows.slice(cut);
  if (!tail.length) return head;
  const sum = (pick: (r: StatRow) => number) => tail.reduce((acc, r) => acc + pick(r), 0);
  return [...head, { key: REST, name: "Решта", color: "var(--m-switch-off)", percent: sum((r) => r.percent), total: sum((r) => r.total) }];
}
