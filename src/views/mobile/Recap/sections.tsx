import { useQuery } from "@tanstack/react-query";
import { HiOutlineCalendarDays, HiOutlineFlag } from "react-icons/hi2";

import { useCategories } from "../../../hooks/Budgets/useBudgets";
import { CounterpartyTile } from "../../../mobile/counterpartyTile";
import { plural } from "../../../mobile/plural";
import { Amount, Group, Row } from "../../../mobile/ui/Group";
import { ProgressBar } from "../../../mobile/ui/Page";
import { Tile } from "../../../mobile/ui/Tile";
import { TxRow } from "../../../mobile/ui/TxRow";
import { getAccountsApi } from "../../../services/apiAccounts";
import { getCounterpartiesApi } from "../../../services/apiCounterparties";
import type { HasykFlow, HasykWeek, HasykWeekCategory, HasykYear } from "../../../services/apiHasyk";
import { dayName } from "../Overview/serverTips";
import { Share } from "./parts";
import { spanQuery } from "./recap";
import { useRecapMoney } from "./useRecapMoney";

// Списки, з яких складено підсумки місяця й року. Кожен рядок веде туди, де видно
// самі операції.

interface Span {
  from: string;
  to: string;
  currency: string;
}

export function FlowGroup({ data }: { data: Span & HasykFlow }) {
  const money = useRecapMoney();
  const { income, expense, currency } = data;
  const left = income - expense;
  const scale = Math.max(income, expense, 1);
  const query = spanQuery(data.from, data.to);
  return (
    <Group>
      <Row
        to={`/statistics?flow=income&${query}`}
        title="Прийшло"
        subtitle={<ProgressBar pct={(income / scale) * 100} color="var(--m-chart-income)" height={8} />}
        trailing={<Amount>{money(income, currency)}</Amount>}
      />
      <Row
        to={`/statistics?${query}`}
        title="Витратили"
        subtitle={<ProgressBar pct={(expense / scale) * 100} color="var(--m-chart-expense)" height={8} />}
        trailing={<Amount>{money(expense, currency)}</Amount>}
      />
      <Row
        title={left < 0 ? "Не вистачило" : "Лишилося"}
        trailing={<Amount $tone={left > 0 ? "income" : "default"}>{money(Math.abs(left), currency)}</Amount>}
      />
    </Group>
  );
}

/** before — «У листопаді» чи «Торік»: з чим порівняно кожну категорію. */
export function TopGroup({ data, before }: { data: Span & HasykFlow & { top: HasykWeekCategory[] }; before?: string }) {
  const money = useRecapMoney();
  return (
    <Group>
      {data.top.map((c) => (
        <Row
          key={c.id || c.name}
          to={c.id ? `/statistics/category/${c.id}?${spanQuery(data.from, data.to)}` : undefined}
          leading={<CategoryTile id={c.id} />}
          title={c.name}
          subtitle={
            <Share>
              <ProgressBar pct={(c.total / data.expense) * 100} />
              {before && c.usual > 0 && `${before} ${money(c.usual, data.currency)}`}
            </Share>
          }
          wrapSubtitle
          trailing={<Amount>{money(c.total, data.currency)}</Amount>}
        />
      ))}
    </Group>
  );
}

export function CategoryTile({ id }: { id: string }) {
  const c = useCategories().find((x) => x.id === id);
  return <Tile iconName={c?.icon} color={c?.color} />;
}

export function LargestGroup({ row }: { row: NonNullable<HasykYear["largest"]> }) {
  const categories = useCategories();
  const { data: accounts = [] } = useQuery({ queryKey: ["accounts"], queryFn: getAccountsApi });
  const day = dayName(new Date(row.date).toLocaleDateString("sv-SE"));
  return (
    <Group>
      <TxRow transaction={{ ...row, amount: row.part }} categories={categories} accounts={accounts} subtitle={[day, !row.counterparty?.name && row.note].filter(Boolean).join(" · ")} />
    </Group>
  );
}

export function ShopsGroup({ data }: { data: Span & Pick<HasykYear, "shops"> }) {
  const money = useRecapMoney();
  const { data: counterparties = [] } = useQuery({ queryKey: ["counterparties"], queryFn: getCounterpartiesApi, staleTime: 5 * 60 * 1000 });
  return (
    <Group>
      {data.shops.map((shop) => (
        <Row
          key={shop.id}
          to={`/statistics/counterparty/${shop.id}?${spanQuery(data.from, data.to)}`}
          leading={<CounterpartyTile cp={counterparties.find((c) => c.id === shop.id) ?? { logo: "", icon: "", type: "shop" }} size={36} />}
          title={shop.name}
          subtitle={`${shop.count} ${plural(shop.count, "раз", "рази", "разів")}`}
          trailing={<Amount>{money(shop.total, data.currency)}</Amount>}
        />
      ))}
    </Group>
  );
}

export function SavedRow({ saved: s }: { saved: HasykWeek["saved"][number] }) {
  const money = useRecapMoney();
  return (
    <Row
      to={`/goals/${s.goal_id}`}
      leading={<Tile icon={<HiOutlineFlag size={20} />} tint="green" />}
      title={`Відклали на «${s.name}»`}
      trailing={<Amount $tone="income">+{money(s.amount, s.currency)}</Amount>}
    />
  );
}

export function AheadGroup({ ahead, currency, day }: { ahead: HasykWeek["ahead"]; currency: string; day: (date: string) => string }) {
  const money = useRecapMoney();
  return (
    <Group>
      {ahead.lines.map((l, i) => (
        <Row
          key={i}
          leading={<Tile icon={<HiOutlineCalendarDays size={20} />} tint="gray" />}
          title={l.title}
          subtitle={day(l.date)}
          trailing={l.amount > 0 && <Amount>{money(l.amount, currency)}</Amount>}
        />
      ))}
      {ahead.lines.length > 1 && ahead.total > 0 && <Row title="Разом" trailing={<Amount>{money(ahead.total, currency)}</Amount>} />}
    </Group>
  );
}
