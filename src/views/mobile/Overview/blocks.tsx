import { type ReactNode } from "react";
import { Link } from "react-router-dom";
import styled from "styled-components";
import { format } from "date-fns";
import { uk, enUS } from "date-fns/locale";
import {
  HiOutlineInboxArrowDown,
  HiOutlineUsers,
  HiOutlineBolt,
  HiOutlineArrowUpRight,
  HiOutlineCheckCircle,
  HiOutlineFlag,
  HiOutlineCreditCard,
  HiOutlineBuildingLibrary,
} from "react-icons/hi2";

import { desk } from "../../../desktop/pane";
import { useIsMobile } from "../../../hooks/useIsMobile";
import { ScopeSwitch } from "../../../mobile/ui/ScopeSwitch";
import { formatMoney } from "../../../utils/helpers";
import { Section, SectionAction, Group, Row, Meta } from "../../../mobile/ui/Group";
import { MoneyText, ProgressBar } from "../../../mobile/ui/Page";
import { Tile } from "../../../mobile/ui/Tile";
import { TxRow } from "../../../mobile/ui/TxRow";
import { BudgetRow } from "../Budgets/BudgetRow";
import { byFullness } from "../Budgets/budgets";
import type { AttentionItem, useMobileOverview } from "./useMobileOverview";

// Блоки Огляду: на телефоні один під одним, на ПК у дві колонки.

const ATTENTION_ICONS: Record<AttentionItem["icon"], ReactNode> = {
  inbox: <HiOutlineInboxArrowDown size={20} />,
  owed: <HiOutlineUsers size={20} />,
  utility: <HiOutlineBolt size={20} />,
  debt: <HiOutlineArrowUpRight size={20} />,
};

const AVATAR_COLORS = ["#047857", "#a14708", "#1d4ed8", "#0f766e", "#9f1239"];

const Balance = styled(Link)`
  display: block;
  color: inherit;
  text-decoration: none;
  border-radius: var(--m-radius-tile);
`;

const Label = styled.p`
  margin: 0;
  font-size: 15px;
  color: var(--m-label-2);
`;

const BalanceHead = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
`;

const Big = styled.p`
  margin: 2px 0 0;
  min-height: 52px;
  font-size: clamp(38px, 13.2vw, 56px);
  line-height: 1.08;
  font-weight: 650;
  letter-spacing: -0.045em;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;

  ${desk} {
    font-size: 48px;
  }

  & small {
    font-size: 0.5em;
    letter-spacing: -0.02em;
    color: var(--m-label-2);
  }
`;

const Month = styled(Link)`
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 18px;
  border-radius: var(--m-radius-card);
  background: var(--m-surface);
  color: inherit;
  text-decoration: none;

  &:active {
    background: var(--m-surface-2);
  }

  /* На ПК блок уже лежить на власній панелі: друга рамка всередині зайва. */
  ${desk} {
    margin: -12px;
    padding: 12px;
    border-radius: 12px;
    background: none;

    &:hover {
      background: var(--m-surface);
    }
  }
`;

const Flow = styled.span`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const FlowHead = styled.span`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  font-size: 16px;

  & strong {
    font-size: 20px;
    font-weight: 650;
    letter-spacing: -0.02em;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
`;

const Compare = styled.p`
  margin: 0;
  font-size: 15px;
  line-height: 1.4;
  color: var(--m-label-2);
  text-wrap: pretty;

  & strong {
    font-weight: 600;
    color: var(--m-label);
    white-space: nowrap;
  }
`;

const Avatars = styled(Link)`
  display: flex;
  align-items: center;
  min-height: 44px;
  padding-left: 8px;
  border-radius: var(--m-radius-tile);
  text-decoration: none;
`;

const Avatar = styled.span<{ $color: string }>`
  width: 34px;
  height: 34px;
  margin-left: -8px;
  border-radius: 50%;
  border: 2px solid var(--m-bg);
  box-sizing: border-box;
  display: grid;
  place-items: center;
  font-size: 13px;
  font-weight: 600;
  color: #ffffff;
  background: ${(p) => p.$color};
`;

const GoalLine = styled.span`
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 2px;
`;

interface BlockProps {
  data: ReturnType<typeof useMobileOverview>;
}

export function MemberAvatars({ data }: BlockProps) {
  if (data.members.length === 0) return null;
  return (
  <Avatars to="/settings/users" aria-label={`Сімʼя: ${data.members.length}`}>
    {data.members.slice(0, 4).map((m, i) => (
      <Avatar key={m.id} $color={AVATAR_COLORS[i % AVATAR_COLORS.length]} aria-hidden="true">
        {(m.name || "?").charAt(0).toUpperCase()}
      </Avatar>
    ))}
  </Avatars>
  );
}

export function TotalBalance({ data }: BlockProps) {
  const isMobile = useIsMobile();
  return (
    <div>
      <BalanceHead>
        <Label>{data.isMine ? "На моїх рахунках" : "Усього на рахунках"}</Label>
        {isMobile && <ScopeSwitch />}
      </BalanceHead>
      <Balance to="/accounts" aria-label={data.isMine ? "Мої рахунки" : "Усі рахунки"}>
      <Big>{data.balance === undefined ? "…" : <MoneyText value={formatMoney(data.balance, data.currency, data.language)} />}</Big>
      </Balance>
    </div>
  );
}

export function StartSteps({ data, onAddAccount }: BlockProps & { onAddAccount: () => void }) {
  return (
    <Section title="З чого почати">
      <Group>
        <Row
          onClick={onAddAccount}
          leading={<Tile icon={<HiOutlineCreditCard size={20} />} tint="green" />}
          title="Додати рахунок"
          subtitle="Картка, готівка чи заощадження"
          chevron
        />
        <Row
          to="/settings/integrations"
          leading={<Tile icon={<HiOutlineBuildingLibrary size={20} />} />}
          title="Підключити Monobank"
          subtitle="Рахунки й операції зʼявляться самі"
          chevron
        />
        {data.members.length <= 1 && (
          <Row
            to="/settings/users"
            leading={<Tile icon={<HiOutlineUsers size={20} />} />}
            title="Приєднатися до родини"
            subtitle="Якщо вам дали код із 6 цифр"
            chevron
          />
        )}
      </Group>
    </Section>
  );
}

export function MonthCard({ data }: BlockProps) {
  const month = format(new Date(), "LLLL", { locale: data.language === "uk" ? uk : enUS });
  // «1–24 листопада»: ті самі дні минулого місяця, з якими порівнюємо.
  const prevDays = format(data.prevMonthEnd, "d MMMM", { locale: data.language === "uk" ? uk : enUS });
  const money = (minor: number) => formatMoney(minor, data.currency, data.language, false);
  // Витрати й доходи місяця на одній шкалі, щоб довжини смуг можна було порівняти.
  const scale = Math.max(data.monthExpense, data.monthIncome, 1);
  const diff = data.monthExpense - data.prevMonthExpense;
  return (
    <Month to="/statistics">
      <Flow>
        <FlowHead>
          <span>Витрати за {month}</span>
          <strong>{money(data.monthExpense)}</strong>
        </FlowHead>
        <ProgressBar pct={(data.monthExpense / scale) * 100} color="var(--m-chart-expense)" height={8} />
      </Flow>
      <Flow>
        <FlowHead>
          <span>Доходи за {month}</span>
          <strong>{money(data.monthIncome)}</strong>
        </FlowHead>
        <ProgressBar pct={(data.monthIncome / scale) * 100} color="var(--m-chart-income)" height={8} />
      </Flow>
      {data.prevMonthExpense > 0 && (
        <Compare>
          {Math.abs(diff) < 100 ? (
            <>Витрати такі самі, як за 1–{prevDays}.</>
          ) : (
            <>
              Витратили на <strong>{money(Math.abs(diff))}</strong> {diff > 0 ? "більше" : "менше"}, ніж за
              1–{prevDays}.
            </>
          )}
        </Compare>
      )}
    </Month>
  );
}

export function AttentionList({ data }: BlockProps) {
  if (data.attention.length === 0) return null;
  return (
    <Section title="Потребує уваги">
      <Group>
        {data.attention.map((item) => (
          <Row
            key={item.key}
            to={item.to}
            leading={<Tile icon={ATTENTION_ICONS[item.icon]} tint={item.tint} />}
            title={item.title}
            subtitle={item.subtitle}
            chevron
          />
        ))}
      </Group>
    </Section>
  );
}

/** Найповніші ліміти місяця: тут видно і скільки лишилось, і де вже забагато. */
export function BudgetList({ data, limit = 3 }: BlockProps & { limit?: number }) {
  if (data.budgets.length === 0) return null;
  return (
    <Section title="Бюджети" action={<SectionAction to="/budgets">Усі</SectionAction>}>
      <Group>
        {byFullness(data.budgets)
          .slice(0, limit)
          .map((b) => (
            <BudgetRow key={b.id} budget={b} categories={data.categories} language={data.language} />
          ))}
      </Group>
    </Section>
  );
}

export function PlansList({ data }: BlockProps) {
  if (!data.shopping && !data.goal) return null;
  return (
    <Section title="У планах">
      <Group>
        {data.shopping && (
          <Row
            to={`/shopping/${data.shopping.id}`}
            leading={<Tile icon={<HiOutlineCheckCircle size={20} />} />}
            title={data.shopping.title}
            subtitle={data.shopping.preview}
            trailing={<Meta>Лишилось {data.shopping.left}</Meta>}
            chevron
          />
        )}
        {data.goal && (
          <Row
            to={`/goals/${data.goal.id}`}
            leading={<Tile icon={<HiOutlineFlag size={20} />} />}
            title={data.goal.name}
            subtitle={
              <GoalLine>
                <ProgressBar pct={data.goal.pct} />
                {data.goal.progress}
              </GoalLine>
            }
            trailing={<Meta>{data.goal.pct}%</Meta>}
            chevron
          />
        )}
      </Group>
    </Section>
  );
}

export function RecentList({ data }: BlockProps) {
  if (data.recent.length === 0) return null;
  return (
    <Section title="Останні операції" action={<SectionAction to="/transactions">Усі</SectionAction>}>
      <Group>
        {data.recent.map((tx) => (
          <TxRow
            key={tx.id}
            transaction={tx}
            categories={data.categories}
            accounts={data.accounts}
            subtitle={tx.displaySubtitle}
          />
        ))}
      </Group>
    </Section>
  );
}
