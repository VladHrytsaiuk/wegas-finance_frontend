import { useSettings } from "../../../context/SettingsContext";
import { usePockets } from "../../../hooks/useChildMoney";
import { useUrlState } from "../../../mobile/useUrlState";
import { Amount, Group, Row, Section } from "../../../mobile/ui/Group";
import type { UserProfile } from "../../../services/apiUsers";
import { formatMoney } from "../../../utils/helpers";
import { nextDateText } from "../Templates/templates";
import { howOften } from "./pocket";
import { PocketSheet } from "./PocketSheet";

/** «Родина»: кишенькові кожної дитини. Відкрита дитина — в адресі: сюди ведуть нагадування й платежі. */
export function PocketSection({ members }: { members: UserProfile[] }) {
  const { language } = useSettings();
  const children = members.filter((m) => m.role_id === "child");
  const { data: pockets } = usePockets(children.length > 0);
  const [open, setOpen] = useUrlState<string>("child", "");
  if (children.length === 0 || !pockets) return null;
  const pocketOf = (id: string) => pockets.find((p) => p.child_id === id);
  const opened = children.find((c) => c.id === open);
  const canOpen = (id: string) => pocketOf(id)?.can_edit ?? true;

  return (
    <Section caption="Кишенькові">
      <Group>
        {children.map((child) => {
          const pocket = pocketOf(child.id);
          const often = pocket && howOften(pocket);
          return (
            <Row
              key={child.id}
              onClick={canOpen(child.id) ? () => setOpen(child.id) : undefined}
              title={child.name}
              subtitle={pocket ? pocket.auto_error || `${often![0].toUpperCase()}${often!.slice(1)}, наступні ${nextDateText(pocket.next_date)}` : "Ще не налаштовано"}
              wrapSubtitle
              trailing={pocket && <Amount>{formatMoney(pocket.amount, pocket.currency, language, pocket.amount % 100 !== 0)}</Amount>}
              chevron={canOpen(child.id)}
            />
          );
        })}
      </Group>
      {opened && canOpen(opened.id) && <PocketSheet key={opened.id} child={opened} pocket={pocketOf(opened.id)} onClose={() => setOpen("")} />}
    </Section>
  );
}
