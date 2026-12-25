import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { endOfDay, format } from "date-fns";
import { uk } from "date-fns/locale";

import { statsService, type StatsSlice } from "../../../services/apiStats";
import type { Account, Category } from "../../../types";
import { formatMoney } from "../../../utils/helpers";
import { Group, Row, Section } from "../../../mobile/ui/Group";
import { Sheet } from "../../../mobile/ui/Sheet";
import { TxRow } from "../../../mobile/ui/TxRow";
import { MoreLabel } from "./parts";
import { pointLabel, type TrendPoint, type TrendUnit } from "./statistics";
import type { StatFilters } from "./useStatFilters";

const ALL = 300;

interface Props {
  flow: "expense" | "income";
  filters: StatFilters;
  categories: Category[];
  slice?: StatsSlice;
  /** Скільки показати, доки не натиснуто «Показати всі». */
  shown?: number;
  action?: ReactNode;
  title?: string;
}

/** Найбільші операції періоду; у розрізі категорії чек рахується лише своєю часткою. */
export function LargestList({ flow, filters, categories, slice, shown = 5, action, title = "Найбільші операції" }: Props) {
  const [all, setAll] = useState(false);
  const { filter, accounts, language } = filters;
  const limit = all ? ALL : shown;
  const { data } = useQuery({
    queryKey: ["stats", "largest", flow, filter.from, filter.to, ...filters.scopeKey, slice ?? null, limit],
    queryFn: () => statsService.getLargest(flow, filter, limit, slice),
    placeholderData: (prev) => prev,
  });
  if (!data || data.count === 0) return null;

  return (
    <Section title={title || undefined} action={action}>
      <Group>
        {data.rows.map((row) => {
          const whole = Math.abs(row.amount);
          const day = format(row.date, "d MMMM", { locale: uk });
          // Назву операції бере контрагент; без нього інакше лишилась би сама категорія.
          const about = row.part < whole ? `з чека на ${formatMoney(whole, row.account?.currency || row.currency, language, false)}` : !row.counterparty?.name && row.note;
          return (
            <TxRow
              key={row.id}
              transaction={{ ...row, amount: row.part }}
              categories={categories}
              accounts={accounts as unknown as Account[]}
              subtitle={[day, about].filter(Boolean).join(" · ")}
            />
          );
        })}
        {data.count > shown && (
          <Row
            onClick={() => setAll((v) => !v)}
            title={<MoreLabel>{all ? "Згорнути" : data.count > ALL ? `Показати ${ALL} найбільших` : `Показати всі ${data.count}`}</MoreLabel>}
          />
        )}
      </Group>
    </Section>
  );
}

interface SpanProps extends Props {
  /** Відрізок, вибраний на графіку пальцем. */
  point: TrendPoint | null;
  unit: TrendUnit;
  onClose: () => void;
}

/** З чого склався день, тиждень чи місяць на графіку: операції поверх статистики. */
export function SpanSheet({ point, unit, onClose, filters, ...list }: SpanProps) {
  if (!point) return null;
  const span = { ...filters, filter: { ...filters.filter, from: point.date, to: endOfDay(point.end).getTime() } };
  const label = pointLabel(point, unit);
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()} title={label.charAt(0).toUpperCase() + label.slice(1)}>
      <LargestList {...list} filters={span} shown={30} title="" />
    </Sheet>
  );
}
