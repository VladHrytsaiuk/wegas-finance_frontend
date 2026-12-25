import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";

import { getInvestHistoryApi } from "../../../services/apiInvest";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { Empty } from "../../../mobile/ui/Empty";
import { Group, Meta, Row } from "../../../mobile/ui/Group";
import { SettingsScreen } from "../Settings/SettingsScreen";
import { DataState } from "./DataState";
import { dayText } from "./format";
import { Month } from "./rows";

// Історія змін: хто, що й коли правив. Лише для читання.

const STEP = 100;

export default function InvestHistory() {
  usePageTitle("Історія змін");
  const [limit, setLimit] = useState(STEP);
  const query = useQuery({ queryKey: ["invest", "history", limit], queryFn: () => getInvestHistoryApi(limit), placeholderData: (previous) => previous });
  const { data } = query;
  const items = data ?? [];
  const dayOf = (at: number) => format(at, "yyyy-MM-dd");
  const days = [...new Set(items.map((x) => dayOf(x.at)))];

  return (
    <SettingsScreen title="Історія змін" backLabel="Параметри" backTo="/investments/settings">
      {!data && <DataState query={query} />}
      {data && items.length === 0 && <Empty>Змін ще не було.</Empty>}
      {days.map((day) => (
        <Month key={day} title={dayText(day)}>
          <Group>
            {items
              .filter((x) => dayOf(x.at) === day)
              .map((x) => (
                <Row
                  key={x.id}
                  to={x.entity === "operation" && x.action !== "delete" ? `/investments/operations/${x.entity_id}` : undefined}
                  title={x.summary}
                  trailing={<Meta>{format(x.at, "HH:mm")}</Meta>}
                />
              ))}
          </Group>
        </Month>
      ))}
      {items.length >= limit && (
        <Group>
          <Row onClick={() => setLimit(limit + STEP)} title={<span style={{ color: "var(--m-accent)" }}>Показати давніші</span>} />
        </Group>
      )}
    </SettingsScreen>
  );
}
