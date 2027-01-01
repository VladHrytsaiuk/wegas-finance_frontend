import { ChildMoney } from "../views/mobile/Child/ChildMoney";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { HiOutlineAdjustmentsHorizontal } from "react-icons/hi2";
import { useNavigate } from "react-router-dom";
import styled from "styled-components";

import { AccountTile } from "../mobile/accountTile";
import { Empty } from "../mobile/ui/Empty";
import { Switch } from "../mobile/ui/Field";
import { Amount, Group, Meta, Row, Section, SectionAction } from "../mobile/ui/Group";
import { ProgressBar } from "../mobile/ui/Page";
import { LargeTitle } from "../mobile/ui/Screen";
import { Skeleton, SkeletonRows } from "../mobile/ui/Skeleton";
import { ScopeSwitch } from "../mobile/ui/ScopeSwitch";
import { PrimaryButton, Sheet } from "../mobile/ui/Sheet";
import { Tile } from "../mobile/ui/Tile";
import { getAccountsApi } from "../services/apiAccounts";
import { getCounterpartiesApi } from "../services/apiCounterparties";
import { statsService } from "../services/apiStats";
import { formatMoney } from "../utils/helpers";
import { balanceText } from "../utils/privacy";
import {
  AttentionList,
  BudgetList,
  MemberAvatars,
  MonthCard,
  PlansList,
  RecentList,
  StartSteps,
  TotalBalance,
} from "../views/mobile/Overview/blocks";
import { HasykSlider } from "../views/mobile/Overview/HasykSlider";
import { isUrgentTip } from "../views/mobile/Overview/serverTips";
import type { HasykTask, TakenByHasyk } from "../views/mobile/Overview/useHasykTasks";
import { FirstSteps, type FirstStepsState } from "../views/mobile/Onboarding/FirstSteps";
import { LAST_30_DAYS } from "../views/mobile/Overview/period";
import type { HasykTip } from "../views/mobile/Overview/hasykTip";
import type { useMobileOverview } from "../views/mobile/Overview/useMobileOverview";
import { TrendChart } from "../views/mobile/Statistics/TrendChart";
import { buildRows, percentLabel, trendPoints, type TrendPoint } from "../views/mobile/Statistics/statistics";
import { Block, Column, Columns } from "./Board";
import { QuietButton } from "./QuietButton";

// Огляд на ПК: зліва гроші за 30 днів й операції, справа те, що чекає на дію, і
// рахунки. Які блоки показувати, обирають у «Налаштувати» (замість перетягування).

type Data = ReturnType<typeof useMobileOverview>;

/** Перша панель: заголовок, усі гроші й поруч витрати з доходами. */
const Money = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 20px 40px;

  & > * {
    flex: 1 1 280px;
    min-width: 0;
  }
`;

const HeadActions = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

const Share = styled.span`
  display: flex;
  align-items: center;
  gap: 10px;

  & > :last-child {
    flex-shrink: 0;
    min-width: 3.2em;
    text-align: right;
  }
`;

const BLOCKS = [
  { key: "month", label: "Витрати й доходи" },
  { key: "tasks", label: "Треба розібрати" },
  { key: "hasyk", label: "Порада Гасика" },
  { key: "trend", label: "Динаміка витрат" },
  { key: "recent", label: "Останні операції" },
  { key: "attention", label: "Потребує уваги" },
  { key: "budgets", label: "Бюджети" },
  { key: "accounts", label: "Рахунки" },
  { key: "plans", label: "У планах" },
  { key: "categories", label: "Витрати за категоріями" },
  { key: "shops", label: "Витрати за контрагентами" },
] as const;
type BlockKey = (typeof BLOCKS)[number]["key"];

const STORAGE = "overview_hidden_blocks";
const HIDDEN_AT_FIRST: BlockKey[] = ["shops"];

function readHidden(): BlockKey[] {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE) ?? "null");
    return Array.isArray(saved) ? saved : HIDDEN_AT_FIRST;
  } catch {
    return HIDDEN_AT_FIRST;
  }
}

function SpendingTrend({ data }: { data: Data }) {
  const navigate = useNavigate();
  const { currency, language, range } = data;
  const { data: trend = [] } = useQuery({
    queryKey: ["stats", "mobile-trend", "expense", range.from, range.to, "", data.owner ?? "", currency],
    queryFn: () => statsService.getTrend("expense", { ...range, accountIds: [], currency, owner: data.owner }),
  });
  const { points, unit } = useMemo(() => trendPoints(trend ?? [], range), [trend, range]);
  if (points.length === 0) return null;
  const openDays = (p: TrendPoint) =>
    navigate(`/transactions?${new URLSearchParams({ filter: "expense", period: "custom", from: format(p.date, "yyyy-MM-dd"), to: format(p.end, "yyyy-MM-dd") })}`);
  return (
    <Section title="Динаміка витрат" period={LAST_30_DAYS} action={<SectionAction to="/statistics?period=30d">Статистика</SectionAction>}>
      <TrendChart points={points} unit={unit} color="var(--m-chart-expense)" currency={currency} language={language} height={200} onPick={openDays} />
    </Section>
  );
}

function SpendingTop({ data, by }: { data: Data; by: "category" | "counterparty" }) {
  const { currency, language, range } = data;
  const { data: top } = useQuery({
    queryKey: ["stats", "mobile-top", "expense", by, range.from, range.to, "", data.owner ?? "", currency],
    queryFn: () => statsService.getTopStats("expense", by, { ...range, accountIds: [], currency, owner: data.owner }, 0),
  });
  const { data: counterparties = [] } = useQuery({ queryKey: ["counterparties"], queryFn: getCounterpartiesApi });
  const { rows } = useMemo(() => buildRows(by, top ?? [], data.categories, counterparties), [by, top, data.categories, counterparties]);
  if (rows.length === 0) return null;
  return (
    <Section
      title={by === "category" ? "Витрати за категоріями" : "Витрати за контрагентами"}
      period={LAST_30_DAYS}
      action={<SectionAction to={`/statistics?period=30d${by === "category" ? "" : "&by=counterparty"}`}>Усі</SectionAction>}
    >
      <Group>
        {rows.slice(0, 5).map((row) => (
          <Row
            key={row.key}
            leading={<Tile iconName={row.iconName} logo={row.logo} color={row.color} />}
            title={row.name}
            subtitle={
              <Share>
                <ProgressBar pct={Math.max(1, row.percent)} color={row.color} height={4} />
                <span>{percentLabel(row.percent)}</span>
              </Share>
            }
            trailing={<Amount>{formatMoney(row.total, currency, language, false)}</Amount>}
          />
        ))}
      </Group>
    </Section>
  );
}

const TOP_ACCOUNTS = 6;

function AccountsBlock({ data }: { data: Data }) {
  const { data: accounts = [] } = useQuery({ queryKey: ["accounts"], queryFn: getAccountsApi });
  // Спершу ті, якими користувались останніми.
  const open = accounts
    .filter((a) => !a.is_group && !a.is_archived && (!data.owner || a.user_id === data.owner))
    .sort((a, b) => (b.last_used_at ?? 0) - (a.last_used_at ?? 0));
  if (open.length === 0) return null;
  return (
    <Section title="Рахунки" action={<SectionAction to="/accounts">{open.length > TOP_ACCOUNTS ? `Усі ${open.length}` : "Усі"}</SectionAction>}>
      <Group>
        {open.slice(0, TOP_ACCOUNTS).map((a) => (
          <Row
            key={a.id}
            to={`/accounts/${a.id}`}
            leading={<AccountTile account={a} />}
            title={a.name}
            trailing={<Meta style={{ color: "var(--m-label)" }}>{balanceText(formatMoney(a.balance, a.currency, data.language))}</Meta>}
          />
        ))}
      </Group>
    </Section>
  );
}

interface DesktopOverviewProps {
  isChild: boolean;
  data: Data;
  tip?: HasykTip;
  tasks: HasykTask[];
  taken: TakenByHasyk;
  onHideTip: () => void;
  today: string;
  onAddAccount: () => void;
  /** «Перші кроки», поки вони не пройдені. */
  steps?: FirstStepsState;
}

export function DesktopOverview({ isChild, data, tip, tasks, taken, onHideTip, today, onAddAccount, steps }: DesktopOverviewProps) {
  const [hidden, setHidden] = useState(readHidden);
  const [choosing, setChoosing] = useState(false);
  const shown = (key: BlockKey) => !hidden.includes(key);
  const shownTip = shown("hasyk") ? tip : undefined;
  const toggle = (key: BlockKey, on: boolean) => {
    const next = on ? hidden.filter((k) => k !== key) : [...hidden, key];
    setHidden(next);
    localStorage.setItem(STORAGE, JSON.stringify(next));
  };

  const head = (
    <LargeTitle
      title="Огляд"
      subtitle={today}
      trailing={
        <HeadActions>
          <ScopeSwitch />
          {!data.isNew && (
            <QuietButton onClick={() => setChoosing(true)}>
              <HiOutlineAdjustmentsHorizontal size={17} aria-hidden="true" />
              Налаштувати
            </QuietButton>
          )}
          <MemberAvatars data={data} />
        </HeadActions>
      }
    />
  );

  return (
    <>
      <Columns data-steady="">
        <Column>
          <Block>
            {head}
            <Money>
              <TotalBalance data={data} />
              {!data.isNew && shown("month") && data.flowReady && <MonthCard data={data} compared={shownTip?.key.startsWith("compare-")} />}
            </Money>
          </Block>
          {isChild && !data.isLoading && (
            <Block>
              <ChildMoney />
            </Block>
          )}
          {data.isLoading && (
            <Block>
              <Skeleton />
            </Block>
          )}
          {!data.isLoading && (
            <HasykSlider tasks={shown("tasks") ? tasks : []} tip={shownTip} tipFirst={!!shownTip && isUrgentTip(shownTip)} onHideTip={onHideTip} />
          )}
          {steps && (
            <Block>
              <FirstSteps data={data} steps={steps} onAddAccount={onAddAccount} />
            </Block>
          )}
          {data.isLoading ? null : data.isNew ? (
            !steps && (
            <Block>
              <StartSteps data={data} onAddAccount={onAddAccount} />
            </Block>
            )
          ) : (
            <>
              <Block>{shown("trend") && <SpendingTrend data={data} />}</Block>
              <Block>{shown("recent") && <RecentList data={data} />}</Block>
              {data.noOperations && (
                <Block>
                  <Section title="Останні операції">
                    <Empty>{data.isMine ? "На ваших рахунках операцій ще немає." : data.person ? `На рахунках (${data.person.name}) операцій ще немає.` : "Операцій ще немає. Додайте першу кнопкою «Нова операція» в меню: витрату, дохід, переказ або борг."}</Empty>
                  </Section>
                </Block>
              )}
            </>
          )}
        </Column>
        {data.isLoading && (
          <Column aria-hidden="true">
            <Block>
              <SkeletonRows count={3} />
            </Block>
            <Block>
              <SkeletonRows count={5} />
            </Block>
          </Column>
        )}
        {!data.isLoading && !data.isNew && (
          <Column>
            <Block>{shown("attention") && <AttentionList data={data} taken={shown("tasks") ? taken : undefined} />}</Block>
            <Block>{shown("budgets") && <BudgetList data={data} limit={4} />}</Block>
            <Block>{shown("accounts") && <AccountsBlock data={data} />}</Block>
            <Block>{shown("plans") && <PlansList data={data} />}</Block>
            <Block>{shown("categories") && <SpendingTop data={data} by="category" />}</Block>
            <Block>{shown("shops") && <SpendingTop data={data} by="counterparty" />}</Block>
          </Column>
        )}
      </Columns>

      <Sheet
        open={choosing}
        onOpenChange={setChoosing}
        title="Що показувати в Огляді"
        hideCancel
        footer={
          <PrimaryButton type="button" onClick={() => setChoosing(false)}>
            Готово
          </PrimaryButton>
        }
      >
        <Group>
          {BLOCKS.map((b) => (
            <Row
              key={b.key}
              title={b.label}
              trailing={<Switch checked={shown(b.key)} onChange={(on) => toggle(b.key, on)} label={b.label} />}
            />
          ))}
        </Group>
      </Sheet>
    </>
  );
}
