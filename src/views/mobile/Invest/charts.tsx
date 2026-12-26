import { useState, type ReactNode } from "react";
import { Area, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { format, parseISO } from "date-fns";
import { uk } from "date-fns/locale";
import styled from "styled-components";

import { useIsMobile } from "../../../hooks/useIsMobile";
import { useAmountsHidden } from "../../../utils/privacy";
import { AXIS, Bubble, axisWidth, scale, short } from "../Statistics/axis";
import { Scrubber } from "../Statistics/Scrubber";
import { dayText, monthText } from "./format";

// Графіки інвестицій. Ті самі правила, що й у статистиці: одна шкала, підписані
// осі, точні числа — під курсором або над графіком, коли ведуть пальцем.

const Box = styled.div`
  & :focus {
    outline: none;
  }
`;

const RIGHT = 6;

export interface LinePoint {
  date: string;
  /** Головна лінія: вартість. */
  main: number;
  /** З чим порівнюємо: скільки вкладено. */
  base?: number;
}

interface LineChartProps {
  points: LinePoint[];
  mainName: string;
  baseName?: string;
  money: (value: number) => string;
  height?: number;
  /** Ціна рідко починається з нуля: її шкала — від найменшого до найбільшого. */
  fit?: boolean;
  idle?: ReactNode;
}

interface TipProps {
  active?: boolean;
  payload?: readonly { payload?: unknown }[];
}

/** Шкала ціни: три кроки навколо справжніх значень. */
function fitted(min: number, max: number) {
  const span = max - min || max * 0.02 || 1;
  const power = 10 ** Math.floor(Math.log10(span / 3));
  const step = [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n * 3 >= span) ?? span / 3;
  const from = Math.max(0, Math.floor(min / step) * step);
  const ticks = [from];
  while (ticks[ticks.length - 1] < max - step * 1e-6) ticks.push(ticks[ticks.length - 1] + step);
  return { bottom: from, top: ticks[ticks.length - 1], ticks };
}

const DAY = 86_400_000;

/** Ціни бувають із пропусками в пів року. Щоб відстань на осі була часом, а не
 *  порядковим номером, ставимо рівні кроки й тягнемо останню відому ціну. */
function evenly(points: LinePoint[]): LinePoint[] {
  const days = points.map((p) => Math.round(parseISO(p.date).getTime() / DAY));
  const span = days[days.length - 1] - days[0];
  const usual = span / (points.length - 1);
  if (points.length < 3 || !days.some((d, i) => i > 0 && d - days[i - 1] > usual * 1.6 + 1)) return points;
  const steps = Math.min(span, 180);
  let known = 0;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const day = days[0] + Math.round((span * i) / steps);
    while (known < points.length - 1 && days[known + 1] <= day) known += 1;
    return { ...points[known], date: format(new Date(parseISO(points[0].date).getTime() + (day - days[0]) * DAY + DAY / 2), "yyyy-MM-dd") };
  });
}

/** Підписи осі на рівній відстані; перший і останній є завжди. */
function marks(dates: string[], most: number) {
  const last = dates.length - 1;
  if (last < most) return dates;
  return Array.from({ length: most }, (_, i) => dates[Math.round((last * i) / (most - 1))]);
}

/** Сховані суми: шкала теж нічого не каже. Ціна активу — не секрет, її шкала лишається. */
const dots = () => "••";

export function LineChart({ points: given, mainName, baseName, money, height = 220, fit, idle }: LineChartProps) {
  const hidden = useAmountsHidden();
  const points = evenly(given);
  const isMobile = useIsMobile();
  const axis = axisWidth(isMobile);
  const [date, setDate] = useState<string | null>(null);
  const chosen = points.findIndex((p) => p.date === date);
  const data = points.map((p) => ({ ...p, at: parseISO(p.date).getTime() }));
  const values = data.flatMap((d) => (d.base === undefined ? [d.main] : [d.main, d.base]));
  const lowest = Math.min(...values);
  const { bottom, top, ticks } = fit || lowest < 0 ? fitted(lowest, Math.max(...values)) : { bottom: 0, ...scale(Math.max(...values)) };
  const long = points.length > 1 && data[data.length - 1].at - data[0].at > 400 * DAY;

  const tip = ({ active, payload }: TipProps) => {
    const item = payload?.[0]?.payload as LinePoint | undefined;
    if (!active || !item) return null;
    return (
      <Bubble>
        <p className="quiet">{dayText(item.date)}</p>
        <p className="value">{money(item.main)}</p>
        {baseName && item.base !== undefined && (
          <p className="quiet">
            {baseName}: {money(item.base)}
          </p>
        )}
      </Bubble>
    );
  };

  const last = data[data.length - 1];
  const chart = (
    <Box role="img" aria-label={`${mainName}: ${money(last.main)}${baseName && last.base !== undefined ? `. ${baseName}: ${money(last.base)}` : ""}`}>
      <ResponsiveContainer width="100%" height={height} debounce={50}>
        <ComposedChart data={data} margin={{ top: 8, right: RIGHT, left: 0, bottom: 0 }} accessibilityLayer={false}>
          <CartesianGrid vertical={false} stroke="var(--m-separator)" />
          <XAxis
            dataKey="date"
            tick={({ x, y, payload }: { x: number | string; y: number | string; payload: { value: string } }) => {
              // Крайні підписи стають до краю графіка, а не вилазять за нього.
              const anchor = payload.value === points[0].date ? "start" : payload.value === points[points.length - 1].date ? "end" : "middle";
              return (
                <text x={x} y={y} dy="0.71em" textAnchor={anchor} fontSize={AXIS.fontSize} fill={AXIS.fill}>
                  {format(parseISO(payload.value), long ? "LLL yy" : "d MMM", { locale: uk }).replace(".", "")}
                </text>
              );
            }}
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            ticks={marks(points.map((p) => p.date), isMobile ? 4 : 6)}
            interval={0}
          />
          <YAxis width={axis} domain={[bottom, top]} ticks={ticks} tickFormatter={hidden && !fit ? dots : short} tick={AXIS} tickLine={false} axisLine={false} />
          {!isMobile && <Tooltip content={tip} cursor={{ stroke: "var(--m-label-3)" }} isAnimationActive={false} />}
          {baseName && <Line dataKey="base" stroke="var(--m-chart-before)" strokeWidth={2} strokeDasharray="4 5" dot={false} activeDot={false} isAnimationActive={false} />}
          <Area dataKey="main" stroke="var(--m-chart-income)" strokeWidth={2.5} fill="var(--m-chart-income)" fillOpacity={fit ? 0 : 0.12} dot={false} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </Box>
  );
  if (!isMobile || points.length < 3) return chart;
  const at = points[chosen];
  return (
    <Scrubber
      points
      count={points.length}
      left={axis}
      right={RIGHT}
      selected={chosen}
      onSelect={(i) => setDate(points[i].date)}
      when={at && `${dayText(at.date)}${baseName && at.base !== undefined ? `. ${baseName}: ${money(at.base)}` : ""}`}
      amount={at && money(at.main)}
      idle={idle}
    >
      {chart}
    </Scrubber>
  );
}

export interface MonthBar {
  month: string;
  sure: number;
  maybe: number;
}

/** Виплати по місяцях: суцільне — за графіком, світле — прогноз за минулими. */
export function MonthsChart({ data, money, height = 200, idle }: { data: MonthBar[]; money: (value: number) => string; height?: number; idle?: ReactNode }) {
  const hidden = useAmountsHidden();
  const isMobile = useIsMobile();
  const axis = axisWidth(isMobile);
  const [hovered, setHovered] = useState<number | null>(null);
  const [month, setMonth] = useState<string | null>(null);
  const chosen = data.findIndex((d) => d.month === month);
  const lit = isMobile ? (chosen < 0 ? null : chosen) : hovered;
  const { top, ticks } = scale(Math.max(...data.map((d) => d.sure + d.maybe)));
  const dim = (i: number) => (lit === null || lit === i ? 1 : 0.4);

  const tip = ({ active, payload }: TipProps) => {
    const item = payload?.[0]?.payload as MonthBar | undefined;
    if (!active || !item) return null;
    return (
      <Bubble>
        <p className="quiet">{monthText(item.month)}</p>
        <p className="value">{money(item.sure + item.maybe)}</p>
        {item.maybe > 0 && <p className="quiet">з них прогноз {money(item.maybe)}</p>}
      </Bubble>
    );
  };

  const chart = (
    <Box role="img" aria-label="Виплати по місяцях; ті самі суми є в списку нижче">
      <ResponsiveContainer width="100%" height={height} debounce={50}>
        <BarChart
          data={data}
          margin={{ top: 8, right: 0, left: 0, bottom: 0 }}
          barCategoryGap="26%"
          accessibilityLayer={false}
          onMouseMove={(state) => setHovered(state.activeTooltipIndex == null ? null : Number(state.activeTooltipIndex))}
          onMouseLeave={() => setHovered(null)}
        >
          <CartesianGrid vertical={false} stroke="var(--m-separator)" />
          <XAxis
            dataKey="month"
            tickFormatter={(m: string) => format(parseISO(`${m}-01`), "LLL", { locale: uk }).replace(".", "")}
            tick={AXIS}
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            interval={isMobile ? 1 : 0}
          />
          <YAxis width={axis} domain={[0, top]} ticks={ticks} tickFormatter={hidden ? dots : short} tick={AXIS} tickLine={false} axisLine={false} />
          {!isMobile && <Tooltip content={tip} cursor={{ fill: "var(--m-label)", fillOpacity: 0.04 }} isAnimationActive={false} />}
          <Bar dataKey="sure" stackId="a" fill="var(--m-chart-income)" maxBarSize={36} isAnimationActive={false}>
            {data.map((d, i) => (
              <Cell key={d.month} opacity={dim(i)} />
            ))}
          </Bar>
          <Bar dataKey="maybe" stackId="a" fill="var(--m-chart-income)" fillOpacity={0.4} radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false}>
            {data.map((d, i) => (
              <Cell key={d.month} opacity={dim(i)} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </Box>
  );
  if (!isMobile) return chart;
  const at = data[chosen];
  return (
    <Scrubber
      count={data.length}
      left={axis}
      selected={chosen}
      onSelect={(i) => setMonth(data[i].month)}
      when={at && `${monthText(at.month)}${at.maybe > 0 ? `, з них прогноз ${money(at.maybe)}` : ""}`}
      amount={at && money(at.sure + at.maybe)}
      idle={idle}
    >
      {chart}
    </Scrubber>
  );
}
