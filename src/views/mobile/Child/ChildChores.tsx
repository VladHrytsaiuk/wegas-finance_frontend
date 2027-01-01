import { useState } from "react";
import { HiOutlineCheckCircle, HiOutlineClock, HiOutlineSparkles } from "react-icons/hi2";

import { useSettings } from "../../../context/SettingsContext";
import { useChildMoneyAction, useChores } from "../../../hooks/useChildMoney";
import { ConfirmSheet } from "../../../mobile/ui/ConfirmSheet";
import { Amount, Group, Row, Section } from "../../../mobile/ui/Group";
import { Tile } from "../../../mobile/ui/Tile";
import { cancelMoneyRequestApi, choreDoneApi, type Chore } from "../../../services/apiChildMoney";
import { formatMoney } from "../../../utils/helpers";
import { nextDateText } from "../Templates/templates";
import { choreRepeatLabel } from "./chores";

const ICONS = {
  open: { icon: <HiOutlineSparkles size={20} />, tint: "blue" },
  waiting: { icon: <HiOutlineClock size={20} />, tint: "yellow" },
  later: { icon: <HiOutlineCheckCircle size={20} />, tint: "green" },
} as const;

const about = (chore: Chore) => {
  if (chore.state === "waiting") return "Чекає підтвердження";
  if (chore.state === "later") return `Зроблено. Знову ${nextDateText(chore.next_date)}`;
  if (chore.not_yet) return ["Ще не готово", chore.answer].filter(Boolean).join(". ");
  return choreRepeatLabel(chore.repeat);
};

/** Огляд дитини: справи, за які дають гроші. */
export function ChildChores() {
  const { language } = useSettings();
  const { data: chores } = useChores();
  const [picked, setPicked] = useState<Chore | null>(null);
  const done = useChildMoneyAction("Чекаємо, поки дорослі підтвердять");
  const cancel = useChildMoneyAction("Позначку знято");
  if (!chores?.length) return null;
  const waiting = picked?.state === "waiting";

  return (
    <Section title="Справи">
      <Group>
        {chores.map((chore) => (
          <Row
            key={chore.id}
            onClick={chore.state === "later" || done.isPending ? undefined : () => setPicked(chore)}
            leading={<Tile {...ICONS[chore.state]} />}
            title={chore.title}
            subtitle={about(chore)}
            wrapSubtitle
            trailing={<Amount $tone={chore.state === "open" ? "default" : "muted"}>{formatMoney(chore.amount, chore.currency, language, chore.amount % 100 !== 0)}</Amount>}
            chevron={chore.state === "open"}
          />
        ))}
      </Group>
      <ConfirmSheet
        open={!!picked}
        onOpenChange={(open) => !open && setPicked(null)}
        message={picked?.title ?? ""}
        actions={
          waiting
            ? [{ label: "Ще не зроблено", destructive: true, onSelect: () => picked?.request_id && cancel.mutate(() => cancelMoneyRequestApi(picked.request_id!)) }]
            : [{ label: "Зроблено", onSelect: () => picked && done.mutate(() => choreDoneApi(picked.id)) }]
        }
      />
    </Section>
  );
}
