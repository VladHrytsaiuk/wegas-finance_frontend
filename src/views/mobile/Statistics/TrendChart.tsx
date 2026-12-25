import { useState, type ReactNode } from "react";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import styled from "styled-components";
import { format } from "date-fns";
import { uk } from "date-fns/locale";

import { useIsMobile } from "../../../hooks/useIsMobile";
import { formatMoney } from "../../../utils/helpers";
import { AXIS, Bubble, axisWidth, scale, short } from "./axis";
import { Scrubber } from "./Scrubber";
import { PER, pointLabel, runningTotal, type TrendPoint, type TrendUnit } from "./statistics";

// Динаміка. Стовпчики відповідають «коли витратили», лінія наростання —
// «чи йду я швидше, ніж минулого разу». Шкала й дати підписані, тож розмір
// видно без наведення. Мишею точну суму показує наведення, пальцем — Scrubber.

const Box = styled.div`
  /* recharts малює власну рамку фокуса навколо всього графіка. */
  & :focus {
    outline: none;
  }

  .recharts-bar-rectangle {
    transition: opacity 120ms;
  }
`;

const PACE_RIGHT = 6;

const axisDate = (ms: number, unit: TrendUnit) =>
  format(new Date(ms), unit === "month" ? "LLL" : "d MMM", { locale: uk }).replace(".", "");

interface Props {
  points: TrendPoint[];
  unit: TrendUnit;
  color: string;
  currency: string;
  language: string;
  height?: number;
  /** Своє середнє, копійки: напр. без поточного незавершеного місяця. */
  average?: number;
  /** Натискання на стовпчик: показати, з чого він склався. */
  onPick?: (point: TrendPoint) => void;
  /** Телефон: що показати над графіком, поки день не вибрано. */
  idle?: ReactNode;
}

interface TipProps {
  active?: boolean;
  payload?: readonly { payload?: unknown }[];
}

export function TrendChart({ points, unit, color, currency, language, height = 220, average: given, onPick, idle }: Props) {
  const [hovered, setHovered] = useState<number | null>(null);
  const isMobile = useIsMobile();
  const axis = axisWidth(isMobile);
  // Вибране пальцем лишається, доки на графіку є ця дата.
  const [date, setDate] = useState<number | null>(null);
  const chosen = points.findIndex((p) => p.date === date);
  const lit = isMobile ? (chosen < 0 ? null : chosen) : hovered;
  const data = points.map((p) => ({ ...p, value: p.total / 100 }));
  const { top, ticks } = scale(Math.max(...data.map((d) => d.value)));
  const average = given !== undefined ? given / 100 : data.reduce((sum, d) => sum + d.value, 0) / (data.length || 1);
  const money = (minor: number) => formatMoney(minor, currency, language, false);

  const tip = ({ active, payload }: TipProps) => {
    const item = payload?.[0]?.payload as TrendPoint | undefined;
    if (!active || !item) return null;
    return (
      <Bubble>
        <p className="quiet">{pointLabel(item, unit)}</p>
        <p className="value">{money(item.total)}</p>
      </Bubble>
    );
  };

  const chart = (
    <Box role="img" aria-label={`Динаміка за період. У середньому ${money(average * 100)} ${PER[unit]}`}>
      <ResponsiveContainer width="100%" height={height} debounce={50}>
        <BarChart
          data={data}
          margin={{ top: 8, right: 0, left: 0, bottom: 0 }}
          barCategoryGap={isMobile ? "12%" : data.length > 40 ? "18%" : "26%"}
          accessibilityLayer={false}
          onMouseMove={(state) => setHovered(state.activeTooltipIndex == null ? null : Number(state.activeTooltipIndex))}
          onMouseLeave={() => setHovered(null)}
          onClick={(state) => {
            const point = state.activeTooltipIndex == null ? undefined : points[Number(state.activeTooltipIndex)];
            if (point && point.total > 0) onPick?.(point);
          }}
          style={onPick ? { cursor: "pointer" } : undefined}
        >
          <CartesianGrid vertical={false} stroke="var(--m-separator)" />
          <XAxis
            dataKey="date"
            tickFormatter={(ms) => axisDate(ms, unit)}
            tick={AXIS}
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            minTickGap={unit === "month" ? 8 : 28}
            interval="preserveStartEnd"
          />
          <YAxis
            width={axis}
            domain={[0, top]}
            ticks={ticks}
            tickFormatter={short}
            tick={AXIS}
            tickLine={false}
            axisLine={false}
          />
          {!isMobile && <Tooltip content={tip} cursor={{ fill: "var(--m-label)", fillOpacity: 0.04 }} isAnimationActive={false} />}
          <Bar dataKey="value" radius={[4, 4, 1, 1]} maxBarSize={36} isAnimationActive={false}>
            {data.map((d, i) => (
              <Cell key={d.date} fill={color} opacity={lit === null || lit === i ? 1 : 0.4} />
            ))}
          </Bar>
          {data.length > 2 && average > 0 && (
            <ReferenceLine y={average} stroke="var(--m-label)" strokeOpacity={0.55} strokeDasharray="3 4" />
          )}
        </BarChart>
      </ResponsiveContainer>
    </Box>
  );
  if (!isMobile || points.length < 2) return chart;
  const point = points[chosen];
  return (
    <Scrubber
      count={points.length}
      left={axis}
      selected={chosen}
      onSelect={(i) => setDate(points[i].date)}
      when={point && pointLabel(point, unit)}
      amount={point && money(point.total)}
      onOpen={point && point.total > 0 && onPick ? () => onPick(point) : undefined}
      idle={idle}
    >
      {chart}
    </Scrubber>
  );
}

interface PaceProps {
  points: TrendPoint[];
  before: TrendPoint[];
  color: string;
  currency: string;
  language: string;
  height?: number;
  /** Як назвати попередній період у підказці. */
  beforeName: string;
}

interface PacePoint {
  date: number;
  label: string;
  now?: number;
  before?: number;
}

export function PaceChart({ points, before, color, currency, language, height = 220, beforeName }: PaceProps) {
  const isMobile = useIsMobile();
  const axis = axisWidth(isMobile);
  // Вибране пальцем лишається, доки на графіку є ця дата.
  const [date, setDate] = useState<number | null>(null);
  const chosen = points.findIndex((p) => p.date === date);
  const sums = runningTotal(points);
  const past = runningTotal(before);
  const data: PacePoint[] = points.map((p, i) => ({
    date: p.date,
    label: pointLabel(p, "day"),
    now: sums[i] / 100,
    // Минулий період може бути коротшим (лютий): далі тримається його підсумок.
    before: past.length ? past[Math.min(i, past.length - 1)] / 100 : undefined,
  }));
  const { top, ticks } = scale(Math.max(...data.map((d) => Math.max(d.now ?? 0, d.before ?? 0))));
  const money = (value: number) => formatMoney(Math.round(value * 100), currency, language, false);

  const tip = ({ active, payload }: TipProps) => {
    const item = payload?.[0]?.payload as PacePoint | undefined;
    if (!active || !item) return null;
    return (
      <Bubble>
        <p className="quiet">До {item.label.replace(/^.+?, /, "")}</p>
        <p className="value">{money(item.now ?? 0)}</p>
        {item.before !== undefined && (
          <p className="quiet">
            {beforeName}: {money(item.before)}
          </p>
        )}
      </Bubble>
    );
  };

  const chart = (
    <Box role="img" aria-label={`Наростаючий підсумок: ${money(data.at(-1)?.now ?? 0)}. ${beforeName}: ${money(data.at(-1)?.before ?? 0)}`}>
      <ResponsiveContainer width="100%" height={height} debounce={50}>
        <ComposedChart data={data} margin={{ top: 8, right: PACE_RIGHT, left: 0, bottom: 0 }} accessibilityLayer={false}>
          <CartesianGrid vertical={false} stroke="var(--m-separator)" />
          <XAxis
            dataKey="date"
            tickFormatter={(ms) => axisDate(ms, "day")}
            tick={AXIS}
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            minTickGap={28}
            interval="preserveStartEnd"
          />
          <YAxis width={axis} domain={[0, top]} ticks={ticks} tickFormatter={short} tick={AXIS} tickLine={false} axisLine={false} />
          {!isMobile && <Tooltip content={tip} cursor={{ stroke: "var(--m-label-3)" }} isAnimationActive={false} />}
          <Line dataKey="before" stroke="var(--m-chart-before)" strokeWidth={2} strokeDasharray="4 5" dot={false} activeDot={false} isAnimationActive={false} />
          <Area dataKey="now" stroke={color} strokeWidth={2.5} fill={color} fillOpacity={0.12} dot={false} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </Box>
  );
  if (!isMobile || points.length < 2) return chart;
  const at = data[chosen];
  return (
    <Scrubber
      points
      count={points.length}
      left={axis}
      right={PACE_RIGHT}
      selected={chosen}
      onSelect={(i) => setDate(points[i].date)}
      when={at && `До ${at.label.replace(/^.+?, /, "")}${at.before === undefined ? "" : `. ${beforeName}: ${money(at.before)}`}`}
      amount={at && money(at.now ?? 0)}
    >
      {chart}
    </Scrubber>
  );
}

export interface MonthFlow {
  date: number;
  income: number;
  expense: number;
}

interface FlowProps {
  data: MonthFlow[];
  currency: string;
  language: string;
  height?: number;
  onPick?: (month: MonthFlow) => void;
  idle?: ReactNode;
}

/** Доходи поруч із витратами по місяцях: видно, коли пішло більше, ніж прийшло. */
export function FlowChart({ data, currency, language, height = 220, onPick, idle }: FlowProps) {
  const [hovered, setHovered] = useState<number | null>(null);
  const isMobile = useIsMobile();
  const axis = axisWidth(isMobile);
  // Вибране пальцем лишається, доки на графіку є ця дата.
  const [date, setDate] = useState<number | null>(null);
  const chosen = data.findIndex((d) => d.date === date);
  const lit = isMobile ? (chosen < 0 ? null : chosen) : hovered;
  const rows = data.map((d) => ({ ...d, in: d.income / 100, out: d.expense / 100 }));
  const { top, ticks } = scale(Math.max(...rows.map((r) => Math.max(r.in, r.out))));
  const money = (minor: number) => formatMoney(minor, currency, language, false);
  const dim = (i: number) => (lit === null || lit === i ? 1 : 0.4);

  const tip = ({ active, payload }: TipProps) => {
    const item = payload?.[0]?.payload as MonthFlow | undefined;
    if (!active || !item) return null;
    const left = item.income - item.expense;
    return (
      <Bubble>
        <p className="quiet">{pointLabel({ date: item.date, end: item.date, total: 0 }, "month")}</p>
        <p>Доходи: {money(item.income)}</p>
        <p>Витрати: {money(item.expense)}</p>
        <p className="value">
          {left < 0 ? "Не вистачило" : "Лишилось"} {money(Math.abs(left))}
        </p>
      </Bubble>
    );
  };

  const chart = (
    <Box role="img" aria-label="Доходи й витрати по місяцях; ті самі суми є в списку місяців">
      <ResponsiveContainer width="100%" height={height} debounce={50}>
        <BarChart
          data={rows}
          margin={{ top: 8, right: 0, left: 0, bottom: 0 }}
          barCategoryGap="22%"
          barGap={2}
          accessibilityLayer={false}
          onMouseMove={(state) => setHovered(state.activeTooltipIndex == null ? null : Number(state.activeTooltipIndex))}
          onMouseLeave={() => setHovered(null)}
          onClick={(state) => {
            const month = state.activeTooltipIndex == null ? undefined : data[Number(state.activeTooltipIndex)];
            if (month) onPick?.(month);
          }}
          style={onPick ? { cursor: "pointer" } : undefined}
        >
          <CartesianGrid vertical={false} stroke="var(--m-separator)" />
          <XAxis dataKey="date" tickFormatter={(ms) => axisDate(ms, "month")} tick={AXIS} tickLine={false} axisLine={false} tickMargin={8} minTickGap={8} />
          <YAxis width={axis} domain={[0, top]} ticks={ticks} tickFormatter={short} tick={AXIS} tickLine={false} axisLine={false} />
          {!isMobile && <Tooltip content={tip} cursor={{ fill: "var(--m-label)", fillOpacity: 0.04 }} isAnimationActive={false} />}
          <Bar dataKey="in" radius={[4, 4, 1, 1]} maxBarSize={22} isAnimationActive={false}>
            {rows.map((r, i) => (
              <Cell key={r.date} fill="var(--m-chart-income)" opacity={dim(i)} />
            ))}
          </Bar>
          <Bar dataKey="out" radius={[4, 4, 1, 1]} maxBarSize={22} isAnimationActive={false}>
            {rows.map((r, i) => (
              <Cell key={r.date} fill="var(--m-chart-expense)" opacity={dim(i)} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </Box>
  );
  if (!isMobile || data.length < 2) return chart;
  const month = data[chosen];
  const left = month ? month.income - month.expense : 0;
  const name = month && format(month.date, "LLLL", { locale: uk });
  return (
    <Scrubber
      count={data.length}
      left={axis}
      selected={chosen}
      onSelect={(i) => setDate(data[i].date)}
      idle={idle}
      when={month && `${name}: +${money(month.income)}, −${money(month.expense)}`}
      amount={month && `${left < 0 ? "Не вистачило" : "Лишилось"} ${money(Math.abs(left))}`}
    >
      {chart}
    </Scrubber>
  );
}
