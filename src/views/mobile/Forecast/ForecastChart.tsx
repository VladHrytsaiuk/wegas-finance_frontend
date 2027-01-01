import { useState } from "react";
import { format, parseISO } from "date-fns";
import { uk } from "date-fns/locale";
import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { useIsMobile } from "../../../hooks/useIsMobile";
import type { HasykForecast } from "../../../services/apiHasyk";
import { AXIS, Bubble, axisWidth, short } from "../Statistics/axis";
import { Scrubber } from "../Statistics/Scrubber";

// Лінія — найімовірніший залишок, смуга навколо — від гіршого до кращого місяця.

const RIGHT = 6;
const LINE = "var(--m-accent)";

const dayText = (day: string) => format(parseISO(day), "d MMMM", { locale: uk });

/** Круглі поділки, що охоплюють і мінус: залишок може піти нижче нуля. */
function bounds(low: number, high: number) {
  const span = Math.max(high - Math.min(low, 0), 1);
  const power = 10 ** Math.floor(Math.log10(span / 3));
  const step = [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n * 4 >= span) ?? span;
  const bottom = Math.min(0, Math.floor(low / step));
  const top = Math.max(1, Math.ceil(high / step));
  return Array.from({ length: top - bottom + 1 }, (_, i) => (bottom + i) * step);
}

interface Props {
  days: HasykForecast["days"];
  money: (minor: number) => string;
}

export function ForecastChart({ days, money }: Props) {
  const isMobile = useIsMobile();
  const [chosen, setChosen] = useState("");
  const at = days.findIndex((d) => d.date === chosen);
  const data = days.map((d) => ({ ...d, mid: d.mid / 100, range: [d.low / 100, d.high / 100] }));
  const ticks = bounds(Math.min(...days.map((d) => d.low)) / 100, Math.max(...days.map((d) => d.high)) / 100);
  // Мінус перед числом теж займає місце.
  const axis = axisWidth(isMobile) + (ticks[0] < 0 ? 7 : 0);
  const span = (d: HasykForecast["days"][number]) => (d.low === d.high ? "" : `від ${money(d.low)} до ${money(d.high)}`);
  const end = days[days.length - 1];

  const tip = ({ active, payload }: { active?: boolean; payload?: readonly { payload?: unknown }[] }) => {
    const item = payload?.[0]?.payload as { date: string } | undefined;
    const day = item && days.find((d) => d.date === item.date);
    if (!active || !day) return null;
    return (
      <Bubble>
        <p className="quiet">{dayText(day.date)}</p>
        <p className="value">{money(day.mid)}</p>
        {span(day) && <p className="quiet">{span(day)}</p>}
      </Bubble>
    );
  };

  const chart = (
    <div role="img" aria-label={`Прогноз залишку: ${dayText(end.date)} приблизно ${money(end.mid)}${span(end) && `, ${span(end)}`}`}>
      <ResponsiveContainer width="100%" height={isMobile ? 220 : 280} debounce={50}>
        <ComposedChart data={data} margin={{ top: 8, right: RIGHT, left: 0, bottom: 0 }} accessibilityLayer={false}>
          <CartesianGrid vertical={false} stroke="var(--m-separator)" />
          <XAxis
            dataKey="date"
            tickFormatter={(day: string) => format(parseISO(day), "d MMM", { locale: uk }).replace(".", "")}
            tick={AXIS}
            tickLine={false}
            axisLine={false}
            tickMargin={8}
            minTickGap={28}
            interval="preserveStartEnd"
          />
          <YAxis width={axis} domain={[ticks[0], ticks[ticks.length - 1]]} ticks={ticks} tickFormatter={short} tick={AXIS} tickLine={false} axisLine={false} />
          {!isMobile && <Tooltip content={tip} cursor={{ stroke: "var(--m-label-3)" }} isAnimationActive={false} />}
          <Area dataKey="range" stroke="none" fill={LINE} fillOpacity={0.16} activeDot={false} isAnimationActive={false} />
          {ticks[0] < 0 && <ReferenceLine y={0} stroke="var(--m-danger)" strokeOpacity={0.7} />}
          <Line dataKey="mid" stroke={LINE} strokeWidth={2.5} dot={false} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
  if (!isMobile) return chart;
  const day = days[at];
  return (
    <Scrubber
      points
      count={days.length}
      left={axis}
      right={RIGHT}
      selected={at}
      onSelect={(i) => setChosen(days[i].date)}
      when={day && [dayText(day.date), span(day)].filter(Boolean).join(", ")}
      amount={day && money(day.mid)}
    >
      {chart}
    </Scrubber>
  );
}
