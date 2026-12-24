import { useMemo } from "react";
import { format, subDays } from "date-fns";
import { useSearchParams } from "react-router-dom";

import { useUrlState } from "../mobile/useUrlState";
import { PERIODS, periodRange, type CustomRange, type PeriodKey } from "../views/mobile/Statistics/statistics";

const KEYS: PeriodKey[] = [...PERIODS.map((p) => p.key), "custom"];
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Період в адресі: ?period=month або ?period=custom&from=…&to=… */
export function usePeriodParam(fallback: PeriodKey) {
  const [params, setParams] = useSearchParams();
  const [period, setPeriod] = useUrlState<PeriodKey>("period", fallback, KEYS);
  const fromParam = params.get("from") ?? "";
  const toParam = params.get("to") ?? "";

  const custom = useMemo<CustomRange>(
    () => ({
      from: DAY.test(fromParam) ? fromParam : format(subDays(new Date(), 29), "yyyy-MM-dd"),
      to: DAY.test(toParam) ? toParam : format(new Date(), "yyyy-MM-dd"),
    }),
    [fromParam, toParam],
  );
  const setCustom = (next: CustomRange) =>
    setParams(
      (prev) => {
        const copy = new URLSearchParams(prev);
        copy.set("period", "custom");
        copy.set("from", next.from);
        copy.set("to", next.to);
        return copy;
      },
      { replace: true },
    );
  const range = useMemo(() => periodRange(period, custom), [period, custom]);

  return { period, setPeriod, custom, setCustom, range };
}
