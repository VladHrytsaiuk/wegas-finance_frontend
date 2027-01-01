import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import styled from "styled-components";
import {
  HiOutlineCloudArrowUp,
  HiOutlineInboxArrowDown,
  HiOutlineUsers,
  HiOutlineBolt,
  HiOutlineArrowUpRight,
  HiOutlineCheckCircle,
  HiOutlineFlag,
  HiOutlineCreditCard,
  HiOutlineBuildingLibrary,
} from "react-icons/hi2";

import { LAST_30_DAYS, thisMonth } from "./period";
import { desk } from "../../../desktop/pane";
import { useIsMobile } from "../../../hooks/useIsMobile";
import { AvatarFace } from "../../../mobile/ui/Avatar";
import { Bone } from "../../../mobile/ui/Skeleton";
import { ScopeSwitch } from "../../../mobile/ui/ScopeSwitch";
import { useWaitingOperations } from "../../../offline/outbox";
import { useCategoryReview } from "../../../hooks/useCategoryReview";
import { CategoryReviewRow } from "../CategoryReview/CategoryReviewRow";
import { CategoryReviewSheet } from "../CategoryReview/CategoryReviewSheet";
import { formatMoney } from "../../../utils/helpers";
import { balanceText } from "../../../utils/privacy";
import { HideAmounts } from "../../../mobile/ui/HideAmounts";
import { TotalAccounts } from "../../../mobile/ui/TotalAccounts";
import { plural } from "../../../mobile/plural";
import { Section, SectionAction, Group, Row, Meta } from "../../../mobile/ui/Group";
import { MoneyText, ProgressBar } from "../../../mobile/ui/Page";
import { Tile } from "../../../mobile/ui/Tile";
import { TxRow } from "../../../mobile/ui/TxRow";
import { useBudgetDay } from "../../../hooks/Budgets/useBudgets";
import { BudgetRow } from "../Budgets/BudgetRow";
import { byFullness } from "../Budgets/budgets";
import { REMINDER_ICONS } from "../Reminders/reminders";
import type { TakenByHasyk } from "./useHasykTasks";
import type { AttentionItem, useMobileOverview } from "./useMobileOverview";

// Блоки Огляду: на телефоні один під одним, на ПК у дві колонки.

const ATTENTION_ICONS: Record<Extract<AttentionItem["icon"], string>, ReactNode> = {
  inbox: <HiOutlineInboxArrowDown size={20} />,
  owed: <HiOutlineUsers size={20} />,
  utility: <HiOutlineBolt size={20} />,
  debt: <HiOutlineArrowUpRight size={20} />,
};

// Перші чотири — хустки родини Гасика (public/OurBranding/tokens.css), жовта темніша, щоб читалась літера.
const AVATAR_COLORS = ["#006d4f", "#a8431a", "#2347d9", "#8f5c00", "#9f1239"];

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

const Total = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
`;

const Big = styled.p`
  margin: 2px 0 0;
  min-height: 44px;
  font-size: clamp(32px, 11.4vw, 48px);
  line-height: 1.1;
  font-weight: 700;
  letter-spacing: -0.035em;
  white-space: nowrap;

  ${desk} {
    font-size: 44px;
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
  /* Блок уже лежить на власній картці: видно лише підсвітку. */
  margin: -12px;
  padding: 12px;
  border-radius: 12px;
  color: inherit;
  text-decoration: none;

  &:active {
    background: color-mix(in srgb, var(--m-label) 6%, transparent);
  }

  ${desk} {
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

const NoWrap = styled.span`
  white-space: nowrap;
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

/** Картка Огляду на телефоні: заголовок усередині, список розкривається до її країв. */
export const Card = styled.section`
  --group-bg: transparent;
  --group-radius: 0;
  --group-margin: 0 -16px -6px;
  display: flex;
  flex-direction: column;
  gap: 24px;
  padding: 16px;
  border-radius: var(--m-radius-card);
  background: var(--m-card);

  &:empty {
    display: none;
  }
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
        <AvatarFace person={m} />
      </Avatar>
    ))}
  </Avatars>
  );
}

export function TotalBalance({ data }: BlockProps) {
  const isMobile = useIsMobile();
  return (
    <div data-tour="balance">
      <BalanceHead>
        <Label>{data.isMine ? "На моїх рахунках" : data.person ? `На рахунках: ${data.person.name}` : "Усього на рахунках"}</Label>
        {isMobile && <ScopeSwitch />}
      </BalanceHead>
      <Total>
      <Balance to="/accounts" aria-label={data.isMine ? "Мої рахунки" : data.person ? `Рахунки: ${data.person.name}` : "Усі рахунки"}>
      <Big>{data.balance === undefined ? data.isLoading ? <Bone $w={200} $h={36} $round={10} /> : "…" : <MoneyText value={balanceText(formatMoney(data.balance, data.currency, data.language))} />}</Big>
      </Balance>
      {data.balance !== undefined && <HideAmounts />}
      </Total>
      {data.balance !== undefined && <TotalAccounts />}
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

export function MonthCard({ data, compared }: BlockProps & { /** Порівняння з попереднім періодом уже сказав Гасик. */ compared?: boolean }) {
  const money = (minor: number) => formatMoney(minor, data.currency, data.language, false);
  // Витрати й доходи на одній шкалі, щоб довжини смуг можна було порівняти.
  const scale = Math.max(data.expense, data.income, 1);
  const diff = data.expense - data.prevExpense;
  return (
    <Month to="/statistics" data-tour="month">
      <Flow>
        <FlowHead>
          <span>Витрати {LAST_30_DAYS}</span>
          <strong>{money(data.expense)}</strong>
        </FlowHead>
        <ProgressBar pct={(data.expense / scale) * 100} color="var(--m-chart-expense)" height={8} />
      </Flow>
      <Flow>
        <FlowHead>
          <span>Доходи {LAST_30_DAYS}</span>
          <strong>{money(data.income)}</strong>
        </FlowHead>
        <ProgressBar pct={(data.income / scale) * 100} color="var(--m-chart-income)" height={8} />
      </Flow>
      {data.prevExpense > 0 && !compared && (
        <Compare>
          {Math.abs(diff) < 100 ? (
            <>Витрати такі самі, як за попередні 30 днів.</>
          ) : (
            <>
              Витратили на <strong>{money(Math.abs(diff))}</strong> {diff > 0 ? "більше" : "менше"}, ніж за попередні <NoWrap>30 днів</NoWrap>.
            </>
          )}
        </Compare>
      )}
    </Month>
  );
}

export function AttentionList({ data, taken }: BlockProps & { taken?: TakenByHasyk }) {
  const waiting = useWaitingOperations();
  const refused = waiting.filter((entry) => entry.error).length;
  const review = useCategoryReview();
  const groups = taken?.categories ? [] : review.groups;
  const attention = taken?.receipts ? data.attention.filter((item) => item.key !== "inbox") : data.attention;
  const [reviewOpen, setReviewOpen] = useState(false);
  const sheet = <CategoryReviewSheet open={reviewOpen} onOpenChange={setReviewOpen} />;
  if (attention.length === 0 && waiting.length === 0 && groups.length === 0) return reviewOpen ? sheet : null;
  return (
    <div data-tour="attention">
    <Section title="Потребує уваги">
      <Group>
        {waiting.length > 0 && (
          <Row
            to="/transactions"
            leading={<Tile icon={<HiOutlineCloudArrowUp size={20} />} tint={refused ? "orange" : "gray"} />}
            title={refused ? "Операції не прийнято" : "Ще не надіслано"}
            subtitle={
              refused
                ? `${refused} ${plural(refused, "потребує", "потребують", "потребують")} виправлення`
                : `${waiting.length} ${plural(waiting.length, "запис чекає", "записи чекають", "записів чекають")} на звʼязок`
            }
            chevron
          />
        )}
        {groups.length > 0 && <CategoryReviewRow groups={groups} onOpen={() => setReviewOpen(true)} />}
        {attention.map((item) => (
          <Row
            key={item.key}
            to={item.to}
            leading={<Tile icon={typeof item.icon === "string" ? ATTENTION_ICONS[item.icon] : REMINDER_ICONS[item.icon.reminder]} tint={item.tint} />}
            title={item.title}
            subtitle={item.subtitle}
            chevron
          />
        ))}
      </Group>
    </Section>
    {sheet}
    </div>
  );
}

/** Найповніші ліміти місяця: тут видно і скільки лишилось, і де вже забагато. */
export function BudgetList({ data, limit = 3 }: BlockProps & { limit?: number }) {
  const { startDay } = useBudgetDay();
  if (data.budgets.length === 0) return null;
  return (
    <Section title="Бюджети" period={startDay === 1 ? thisMonth(data.language) : undefined} action={<SectionAction to="/budgets">Усі</SectionAction>}>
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
    <div data-tour="recent">
    <Section title="Останні операції" action={<SectionAction to="/transactions">Усі</SectionAction>}>
      <Group>
        {data.recent.map((tx) => (
          <TxRow
            key={tx.id}
            transaction={tx}
            categories={data.categories}
            accounts={data.accounts}
            subtitle={tx.displaySubtitle}
            showDay
          />
        ))}
      </Group>
    </Section>
    </div>
  );
}
