import { useState } from "react";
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

import { formatMoney } from "../../../utils/helpers";
import { PER, pointLabel, runningTotal, type TrendPoint, type TrendUnit } from "./statistics";

// Динаміка. Стовпчики відповідають «коли витратили», лінія наростання —
// «чи йду я швидше, ніж минулого разу». Шкала й дати підписані, тож розмір
// видно без наведення; наведення чи дотик показує точну суму.

const Box = styled.div`
  /* recharts малює власну рамку фокуса навколо всього графіка. */
  & :focus {
    outline: none;
  }

  .recharts-bar-rectangle {
    transition: opacity 120ms;
  }
`;

const Bubble = styled.div`
  padding: 7px 11px;
  border-radius: 10px;
  background: var(--m-label);
  color: var(--m-bg);
  font-size: 13px;
  line-height: 1.4;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;

  p {
    margin: 0;
  }
  .quiet {
    opacity: 0.75;
  }
  .value {
    font-size: 15px;
    font-weight: 600;
  }
`;

const AXIS = { fontSize: 12, fill: "var(--m-label-2)" };

/** «12 500» → «12,5 тис.»: шкала має читатися одним поглядом. */
const short = (value: number) => {
  const text = (n: number) => n.toLocaleString("uk-UA", { maximumFractionDigits: 1 });
  if (Math.abs(value) >= 1_000_000) return `${text(value / 1_000_000)} млн`;
  if (Math.abs(value) >= 1000) return `${text(value / 1000)} тис.`;
  return text(value);
};

/** Кругла верхня межа шкали: 3 рівні кроки, найвищий стовпчик не впирається в стелю. */
function scale(max: number) {
  if (max <= 0) return { top: 1, ticks: [0] };
  const rough = max / 3;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((n) => n * power).find((n) => n * 3 >= max) ?? rough;
  return { top: step * 3, ticks: [0, step, step * 2, step * 3] };
}

const axisDate = (ms: number, unit: TrendUnit) =>
  format(new Date(ms), unit === "month" ? "LLL" : "d MMM", { locale: uk }).replace(".", "");

interface Props {
  points: TrendPoint[];
  unit: TrendUnit;
  color: string;
  currency: string;
  language: string;
  height?: number;
  /** Натискання на стовпчик (ПК): показати операції цього відрізка. */
  onPick?: (point: TrendPoint) => void;
}

interface TipProps {
  active?: boolean;
  payload?: readonly { payload?: unknown }[];
}

export function TrendChart({ points, unit, color, currency, language, height = 220, onPick }: Props) {
  const [hovered, setHovered] = useState<number | null>(null);
  const data = points.map((p) => ({ ...p, value: p.total / 100 }));
  const { top, ticks } = scale(Math.max(...data.map((d) => d.value)));
  const average = data.reduce((sum, d) => sum + d.value, 0) / (data.length || 1);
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

  return (
    <Box role="img" aria-label={`Динаміка за період. У середньому ${money(average * 100)} ${PER[unit]}`}>
      <ResponsiveContainer width="100%" height={height} debounce={50}>
        <BarChart
          data={data}
          margin={{ top: 8, right: 0, left: 0, bottom: 0 }}
          barCategoryGap={data.length > 40 ? "18%" : "26%"}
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
            width={58}
            domain={[0, top]}
            ticks={ticks}
            tickFormatter={short}
            tick={AXIS}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip content={tip} cursor={{ fill: "var(--m-label)", fillOpacity: 0.04 }} isAnimationActive={false} />
          <Bar dataKey="value" radius={[4, 4, 1, 1]} maxBarSize={36} isAnimationActive={false}>
            {data.map((d, i) => (
              <Cell key={d.date} fill={color} opacity={hovered === null || hovered === i ? 1 : 0.4} />
            ))}
          </Bar>
          {data.length > 2 && average > 0 && (
            <ReferenceLine y={average} stroke="var(--m-label)" strokeOpacity={0.55} strokeDasharray="3 4" />
          )}
        </BarChart>
      </ResponsiveContainer>
    </Box>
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

  return (
    <Box role="img" aria-label={`Наростаючий підсумок: ${money(data.at(-1)?.now ?? 0)}. ${beforeName}: ${money(data.at(-1)?.before ?? 0)}`}>
      <ResponsiveContainer width="100%" height={height} debounce={50}>
        <ComposedChart data={data} margin={{ top: 8, right: 6, left: 0, bottom: 0 }} accessibilityLayer={false}>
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
          <YAxis width={58} domain={[0, top]} ticks={ticks} tickFormatter={short} tick={AXIS} tickLine={false} axisLine={false} />
          <Tooltip content={tip} cursor={{ stroke: "var(--m-label-3)" }} isAnimationActive={false} />
          <Line dataKey="before" stroke="var(--m-chart-before)" strokeWidth={2} strokeDasharray="4 5" dot={false} activeDot={false} isAnimationActive={false} />
          <Area dataKey="now" stroke={color} strokeWidth={2.5} fill={color} fillOpacity={0.12} dot={false} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </Box>
  );
}
