import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { HiPlus } from "react-icons/hi2";
import styled from "styled-components";

import {
  getGoalsApi,
  type GoalWithDoneStatus,
} from "../../../services/apiGoals";
import { useSettings } from "../../../context/SettingsContext";
import { formatMoney, getUploadedFileUrl } from "../../../utils/helpers";
import { balanceText, useAmountsHidden } from "../../../utils/privacy";
import {
  Group,
  Row,
  Amount,
  Section,
} from "../../../mobile/ui/Group";
import { NavBar, NavButton } from "../../../mobile/ui/NavBar";
import { LargeTitle } from "../../../mobile/ui/Screen";
import { SearchField } from "../../../mobile/ui/SearchField";
import { ConfirmSheet } from "../../../mobile/ui/ConfirmSheet";
import { Tile } from "../../../mobile/ui/Tile";
import { GoalFormSheet } from "./GoalFormSheet";
import {
  deadlineLabel,
  filterGoals,
  GOAL_SORTS,
  type GoalSort,
  type GoalStats,
  type GoalStatusFilter,
} from "./goals";
import { useUrlState } from "../../../mobile/useUrlState";
import { plural } from "../../../mobile/plural";
import { Page, Body, ProgressBar, SortPick } from "../../../mobile/ui/Page";
import { ScreenState } from "../../../mobile/ui/Loader";
import { Empty, NothingFound } from "../../../mobile/ui/Empty";
import { Chip, ChipRow } from "../../../mobile/ui/Chips";

// Цілі: прогрес, дедлайн, пошук, фільтри й сортування старої сторінки.

const Sub = styled.span`
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 4px;
  white-space: normal;
`;

const Deadline = styled.span<{ $tone: "accent" | "warning" | "muted" }>`
  margin-top: -4px;
  color: ${(p) => (p.$tone === "accent" ? "var(--m-accent)" : p.$tone === "warning" ? "var(--m-warn)" : "inherit")};
`;

const STATUS_FILTERS: { value: GoalStatusFilter; label: string }[] = [
  { value: "all", label: "Усі" },
  { value: "active", label: "Активні" },
  { value: "reached", label: "Досягнуті" },
  { value: "paused", label: "На паузі" },
  { value: "failed", label: "Невдалі" },
];

const STATUSES = STATUS_FILTERS.map((f) => f.value);
const SORTS = GOAL_SORTS.map((s) => s.value);

const tone = (goal: GoalWithDoneStatus, stats: GoalStats) =>
  stats.isCompleted
    ? "accent"
    : stats.isOverdue || goal.status === "failed" || stats.isUrgent
      ? "warning"
      : "muted";

export default function MobileGoals() {
  const navigate = useNavigate();
  const { language } = useSettings();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useUrlState<GoalStatusFilter>("status", "all", STATUSES);
  const [currency, setCurrency] = useUrlState<string>("currency", "");
  const [sort, setSort] = useUrlState<GoalSort>("sort", "deadline-asc", SORTS);
  const [sortOpen, setSortOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  useAmountsHidden();

  const { data: goals = [], isLoading } = useQuery({
    queryKey: ["goals"],
    queryFn: getGoalsApi,
  });
  const currencies = useMemo(
    () => [...new Set(goals.map((g) => g.currency))].sort(),
    [goals],
  );
  const visible = useMemo(
    () => filterGoals(goals, { query, status, currency, sort }),
    [goals, query, status, currency, sort],
  );

  // Лише ті статуси, які справді є; вибраний не зникає.
  const statuses = STATUS_FILTERS.filter(
    (f) => f.value === "all" || f.value === status || filterGoals(goals, { query: "", status: f.value, currency: "", sort }).length > 0,
  );

  return (
    <Page>
      <NavBar
        backLabel="Ще"
        onBack={() => navigate("/more")}
        trailing={
          <NavButton
            type="button"
            aria-label="Нова ціль"
            onClick={() => setCreating(true)}
          >
            <HiPlus size={24} />
          </NavButton>
        }
      />
      <Body>
        <LargeTitle title="Цілі" />

        {goals.length > 0 && (
          <>
            <SearchField
              value={query}
              onChange={setQuery}
              label="Пошук цілей"
            />
            {(statuses.length > 2 || currencies.length > 1) && <ChipRow role="group" aria-label="Статус">
              {statuses.map((f) => (
                <Chip
                  key={f.value}
                  type="button"
                  $active={status === f.value}
                  onClick={() => setStatus(f.value)}
                >
                  {f.label}
                </Chip>
              ))}
              {currencies.length > 1 &&
                currencies.map((cur) => (
                  <Chip
                    key={cur}
                    type="button"
                    $active={currency === cur}
                    onClick={() => setCurrency(currency === cur ? "" : cur)}
                  >
                    {cur}
                  </Chip>
                ))}
            </ChipRow>}
          </>
        )}

        {visible.length > 0 && (
          <Section
            caption={`${visible.length} ${plural(visible.length, "ціль", "цілі", "цілей")}`}
            action={
              <SortPick onClick={() => setSortOpen(true)} label={GOAL_SORTS.find((s) => s.value === sort)?.label} />
            }
          >
            <Group>
              {visible.map(({ goal, stats }) => {
                const photo = getUploadedFileUrl(goal.photo_url);
                return (
                  <Row
                    key={goal.id}
                    to={`/goals/${goal.id}`}
                    leading={
                      <Tile
                        logo={photo}
                        iconName={goal.icon}
                        color={goal.color}
                        size={40}
                      />
                    }
                    title={goal.name}
                    subtitle={
                      <Sub>
                        <ProgressBar pct={stats.percentage} color={goal.color || undefined} />
                        <span>
                        {balanceText(formatMoney(goal.current_amount, goal.currency, language, false))} з{" "}
                        {balanceText(formatMoney(goal.target_amount, goal.currency, language, false))}
                        </span>
                        <Deadline $tone={tone(goal, stats)}>{deadlineLabel(goal, stats)}</Deadline>
                      </Sub>
                    }
                    trailing={
                      <Amount>{Math.round(stats.percentage)}%</Amount>
                    }
                    chevron
                  />
                );
              })}
            </Group>
          </Section>
        )}

{isLoading && <ScreenState loading />}
        {!isLoading && goals.length === 0 && (
          <Empty pose="vidkladaiemo" title="Перша ціль" action={{ label: "Створити ціль", onClick: () => setCreating(true) }}>
            Ноутбук, відпустка чи запас на чорний день. Назвіть суму, а Гасик рахуватиме, скільки лишилось.
          </Empty>
        )}
        {!isLoading && goals.length > 0 && visible.length === 0 && (
          <NothingFound />
        )}
      </Body>

      <ConfirmSheet
        open={sortOpen}
        onOpenChange={setSortOpen}
        message="Сортувати цілі"
        actions={GOAL_SORTS.map((s) => ({
          label: s.value === sort ? `✓ ${s.label}` : s.label,
          onSelect: () => setSort(s.value),
        }))}
      />
      {creating && (
        <GoalFormSheet
          open={creating}
          onOpenChange={(open) => !open && setCreating(false)}
        />
      )}
    </Page>
  );
}
