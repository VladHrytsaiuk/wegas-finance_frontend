import { useState } from "react";

import { useSettings } from "../../../context/SettingsContext";
import { useChores } from "../../../hooks/useChildMoney";
import { Amount, Group, Row, Section } from "../../../mobile/ui/Group";
import type { Chore } from "../../../services/apiChildMoney";
import type { UserProfile } from "../../../services/apiUsers";
import { formatMoney } from "../../../utils/helpers";
import { nextDateText } from "../Templates/templates";
import { choreRepeatLabel } from "./chores";
import { ChoreSheet } from "./ChoreSheet";

/** «Родина»: справи дітей, за які дають гроші. */
export function ChoresSection({ members }: { members: UserProfile[] }) {
  const { language } = useSettings();
  const childList = members.filter((m) => m.role_id === "child");
  const { data: chores } = useChores(childList.length > 0);
  const [opened, setOpened] = useState<Chore | "new" | null>(null);
  if (childList.length === 0 || !chores) return null;

  const about = (chore: Chore) =>
    [
      childList.find((c) => c.id === chore.user_id)?.name,
      chore.state === "waiting" ? "чекає підтвердження" : chore.state === "later" ? `знову ${nextDateText(chore.next_date)}` : choreRepeatLabel(chore.repeat).toLowerCase(),
    ]
      .filter(Boolean)
      .join(", ");

  return (
    <Section caption="Справи з винагородою">
      <Group>
        {chores.map((chore) => (
          <Row
            key={chore.id}
            onClick={() => setOpened(chore)}
            title={chore.title}
            subtitle={about(chore)}
            trailing={<Amount>{formatMoney(chore.amount, chore.currency, language, chore.amount % 100 !== 0)}</Amount>}
            chevron
          />
        ))}
        <Row onClick={() => setOpened("new")} title={<span style={{ color: "var(--m-accent)" }}>Додати справу</span>} />
      </Group>
      {opened && <ChoreSheet childList={childList} chore={opened === "new" ? undefined : opened} onClose={() => setOpened(null)} />}
    </Section>
  );
}
