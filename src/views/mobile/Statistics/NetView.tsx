import { useMemo, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";

import { useIsMobile } from "../../../hooks/useIsMobile";
import { statsService } from "../../../services/apiStats";
import { Empty } from "../../../mobile/ui/Empty";
import { Amount, Group, Row, Section } from "../../../mobile/ui/Group";
import { ScreenState } from "../../../mobile/ui/Loader";
import { MoneyText, ProgressBar } from "../../../mobile/ui/Page";
import { Dot, Figure, Legend, Summary, Total } from "./parts";
import { lastYear, monthPoints, monthRange, monthTitle } from "./statistics";
import { FlowChart } from "./TrendChart";
import type { StatFilters } from "./useStatFilters";

interface Props {
  filters: StatFilters;
  /** На ПК підсумок і місяці — у різних блоках. */
  layout: (figure: ReactNode, months: ReactNode) => ReactNode;
}

/** «Підсумок»: скільки прийшло, скільки пішло й що лишилось — за період і по місяцях. */
export function NetView({ filters, layout }: Props) {
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const { filter, compare, scopeKey, money, link, currency, language } = filters;
  const year = useMemo(() => lastYear(), []);

  const { data } = useQuery({
    queryKey: ["stats", "net", filter.from, filter.to, ...scopeKey],
    queryFn: () => statsService.getDashboard(filter),
    placeholderData: (prev) => prev,
  });
  const before = compare?.range;
  const { data: past } = useQuery({
    queryKey: ["stats", "net", before?.from, before?.to, ...scopeKey],
    queryFn: () => statsService.getDashboard({ ...filter, ...before }),
    enabled: !!before,
  });
  const byMonth = (flow: "income" | "expense") => ({
    queryKey: ["stats", "months", flow, year.from, ...scopeKey, null],
    queryFn: () => statsService.getTrend(flow, { ...filter, ...year }, { byMonth: true }),
  });
  const { data: income } = useQuery(byMonth("income"));
  const { data: expense } = useQuery(byMonth("expense"));

  const months = useMemo(() => {
    const { months: dates, totals } = monthPoints(income ?? [], expense ?? []);
    return dates.map((date, i) => ({ date, income: totals[0][i], expense: totals[1][i] }));
  }, [income, expense]);

  if (!data || !income || !expense) return layout(<ScreenState loading>Завантаження…</ScreenState>, null);

  const got = data.total_income;
  const spent = data.total_expense;
  const left = got - spent;
  const scale = Math.max(got, spent, 1);
  const pastLeft = past ? past.total_income - past.total_expense : 0;
  // Поточний місяць ще триває: середнє рахуємо за завершеними.
  const done = months.slice(0, -1);
  const average = (pick: "income" | "expense") => done.reduce((sum, m) => sum + m[pick], 0) / (done.length || 1);
  const month = (ms: number) => {
    const { from, to } = monthRange(ms);
    return link("/statistics", { flow: null, period: "custom", from, to });
  };

  const legend = (
    <Legend>
      <span>
        <Dot style={{ background: "var(--m-chart-income)" }} />
        Доходи, у середньому {money(average("income"))}
      </span>
      <span>
        <Dot style={{ background: "var(--m-chart-expense)" }} />
        Витрати, у середньому {money(average("expense"))}
      </span>
    </Legend>
  );
  const figure = (
    <Figure>
      <Summary>
        <Total>
          <MoneyText value={`${left < 0 ? "−" : ""}${money(Math.abs(left))}`} />
        </Total>
        <p>
          {got === 0 && spent === 0 ? (
            "За цей період операцій немає."
          ) : left < 0 ? (
            "Витрачено більше, ніж отримано: різницю взяли із заощаджень або кредиту."
          ) : (
            <>
              Стільки лишилось після витрат{got > 0 && <>, це <strong>{Math.round((left / got) * 100)}%</strong> доходів</>}.
            </>
          )}
          {compare && past && (past.total_income > 0 || past.total_expense > 0) && (
            <>
              {" "}
              {compare.than.charAt(0).toUpperCase() + compare.than.slice(1)} {pastLeft < 0 ? "не вистачило" : "лишилось"}{" "}
              <strong>{money(Math.abs(pastLeft))}</strong>.
            </>
          )}
        </p>
      </Summary>
      <Group>
        <Row
          to={link("/statistics", { flow: "income" })}
          title="Доходи"
          subtitle={<ProgressBar pct={(got / scale) * 100} color="var(--m-chart-income)" height={8} />}
          trailing={<Amount>{money(got)}</Amount>}
          chevron
        />
        <Row
          to={link("/statistics", { flow: null })}
          title="Витрати"
          subtitle={<ProgressBar pct={(spent / scale) * 100} color="var(--m-chart-expense)" height={8} />}
          trailing={<Amount>{money(spent)}</Amount>}
          chevron
        />
      </Group>
      {months.length > 1 && (
        <Section title="По місяцях">
          {!isMobile && legend}
          <FlowChart
            data={months}
            idle={legend}
            currency={currency}
            language={language}
            height={isMobile ? 210 : 280}
            onPick={isMobile ? undefined : (m) => navigate(month(m.date))}
          />
        </Section>
      )}
    </Figure>
  );

  const list =
    months.length === 0 ? (
      <Empty pose="statystyka" title="Рахувати ще нічого">Тут зʼявляться місяці, щойно буде перша операція.</Empty>
    ) : (
      <Section title="Що лишалось щомісяця">
        <Group>
          {[...months].reverse().map((m) => {
            const net = m.income - m.expense;
            return (
              <Row
                key={m.date}
                to={month(m.date)}
                title={monthTitle(m.date)}
                subtitle={`Прийшло ${money(m.income)}, пішло ${money(m.expense)}`}
                wrapSubtitle
                trailing={<Amount $tone={net > 0 ? "income" : "default"}>{`${net > 0 ? "+" : net < 0 ? "−" : ""}${money(Math.abs(net))}`}</Amount>}
              />
            );
          })}
        </Group>
      </Section>
    );

  return layout(figure, list);
}
