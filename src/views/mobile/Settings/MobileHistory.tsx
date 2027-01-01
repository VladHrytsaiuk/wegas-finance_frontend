import { useInfiniteQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { uk } from "date-fns/locale";

import { useSettings } from "../../../context/SettingsContext";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { plural } from "../../../mobile/plural";
import { Empty } from "../../../mobile/ui/Empty";
import { Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { ScreenState } from "../../../mobile/ui/Loader";
import { getFamilyHistoryApi, type HistoryEntry } from "../../../services/apiHistory";
import { formatMoney } from "../../../utils/helpers";
import { dayLabel } from "../Operations/useDayGroups";
import { summaryOf } from "../Transaction/history";
import { WhoBadge } from "../Transaction/HistorySheet";
import { SettingsScreen } from "./SettingsScreen";

// Стрічка змін в операціях родини. Саме появу операцій не показуємо: вони й так в «Операціях».

const byDay = (entries: HistoryEntry[]) => {
  const days: { label: string; entries: HistoryEntry[] }[] = [];
  for (const entry of entries) {
    const label = dayLabel(new Date(entry.at), uk);
    if (days.at(-1)?.label !== label) days.push({ label, entries: [] });
    days.at(-1)!.entries.push(entry);
  }
  return days;
};

export default function MobileHistory() {
  usePageTitle("Історія змін");
  const { language } = useSettings();
  const { data, isLoading, hasNextPage, isFetchingNextPage, fetchNextPage } = useInfiniteQuery({
    queryKey: ["transactions", "history"],
    queryFn: ({ pageParam }) => getFamilyHistoryApi(pageParam),
    initialPageParam: 0,
    getNextPageParam: (last) => last?.next || undefined,
    staleTime: 0,
  });
  const entries = data?.pages.flatMap((page) => page?.entries ?? []) ?? [];

  const titleOf = ({ operation, count = 1 }: HistoryEntry) => {
    const title = operation?.title || "Операція";
    const more = count - 1;
    return more > 0 ? `${title} і ще ${more} ${plural(more, "операція", "операції", "операцій")}` : title;
  };

  return (
    <SettingsScreen title="Історія змін">
      {isLoading ? (
        <ScreenState loading />
      ) : !data ? (
        <ScreenState>Не вдалося завантажити історію.</ScreenState>
      ) : data.pages[0] === null ? (
        <Empty pose="tykho" title="Історія скоро буде">Сервер ще на старій версії. Після оновлення він почне записувати зміни.</Empty>
      ) : entries.length === 0 ? (
        <Empty pose="tykho" title="Змін ще не було">Коли хтось змінить або видалить операцію, це буде видно тут.</Empty>
      ) : (
        byDay(entries).map((day) => (
          <Section key={day.label} caption={day.label}>
            <Group>
              {day.entries.map((entry) => (
                <Row
                  key={entry.id}
                  to={entry.operation && !entry.operation.deleted ? `/transactions/${entry.operation.id}` : undefined}
                  leading={<WhoBadge user={entry.user} />}
                  title={titleOf(entry)}
                  wrapSubtitle
                  subtitle={
                    <>
                      {entry.user?.name ?? "Автоматично"}, {format(entry.at, "HH:mm")}
                      <br />
                      {summaryOf(entry, language)}
                    </>
                  }
                  trailing={
                    entry.operation && (entry.count ?? 1) === 1 ? (
                      <Meta>{formatMoney(Math.abs(entry.operation.amount), entry.operation.currency || "UAH", language)}</Meta>
                    ) : undefined
                  }
                />
              ))}
            </Group>
          </Section>
        ))
      )}
      {hasNextPage && (
        <Group>
          <Row
            onClick={() => fetchNextPage()}
            disabled={isFetchingNextPage}
            title={<span style={{ color: "var(--m-accent)" }}>{isFetchingNextPage ? "Завантажуємо…" : "Показати ще"}</span>}
          />
        </Group>
      )}
    </SettingsScreen>
  );
}
