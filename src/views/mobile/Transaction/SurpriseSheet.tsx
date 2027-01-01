import { useState } from "react";
import { HiCheck } from "react-icons/hi2";

import { AvatarBadge, AvatarFace } from "../../../mobile/ui/Avatar";
import { avatarOf } from "../../../mobile/ui/avatarKeys";
import { Footnote, RowInput } from "../../../mobile/ui/Field";
import { Group, Row, Section } from "../../../mobile/ui/Group";
import { Sheet, SheetTextButton } from "../../../mobile/ui/Sheet";
import { firstDay, lastDay, usualDay, type Surprise } from "./surprise";

interface Person {
  id: string;
  name: string;
  avatar_url?: string;
  role_id?: string;
}

interface Props {
  nested?: boolean;
  people: Person[];
  value: Surprise | null;
  busy?: boolean;
  onClose: () => void;
  /** null — більше не сюрприз. */
  onSave: (value: Surprise | null) => void;
}

const Check = () => <HiCheck size={20} color="var(--m-accent)" aria-hidden="true" />;

/** Для кого сюрприз і коли він відкриється. */
export function SurpriseSheet({ nested, people, value, busy, onClose, onSave }: Props) {
  const [picked, setPicked] = useState<string[]>(() => value?.people ?? (people.length === 1 ? [people[0].id] : []));
  const [until, setUntil] = useState(value?.until ?? usualDay());
  const chosen = picked.filter((id) => people.some((p) => p.id === id));
  const ready = chosen.length > 0 && until >= firstDay() && until <= lastDay();

  return (
    <Sheet
      nested={nested}
      open
      onOpenChange={(open) => !open && onClose()}
      title="Сюрприз"
      trailing={
        <SheetTextButton type="button" $bold disabled={!ready || busy} onClick={() => onSave({ people: chosen, until })}>
          Готово
        </SheetTextButton>
      }
    >
      <Section caption="Для кого">
        <Group>
          {people.map((person) => {
            const active = picked.includes(person.id);
            return (
              <Row
                key={person.id}
                checked={active}
                onClick={() => setPicked(active ? picked.filter((id) => id !== person.id) : [...picked, person.id])}
                leading={
                  avatarOf(person.avatar_url, person.role_id) ? (
                    <AvatarBadge aria-hidden="true">
                      <AvatarFace person={person} />
                    </AvatarBadge>
                  ) : undefined
                }
                title={person.name}
                trailing={active ? <Check /> : undefined}
              />
            );
          })}
        </Group>
      </Section>
      <div>
        <Group>
          <Row
            title="Відкриється"
            trailing={
              <RowInput
                $align="right"
                type="date"
                aria-label="Коли відкриється"
                min={firstDay()}
                max={lastDay()}
                value={until}
                onChange={(e) => e.target.value && setUntil(e.target.value)}
              />
            }
          />
        </Group>
        <Footnote>До цього дня видно лише суму. Магазин, товари, фото й нотатка відкриються самі.</Footnote>
      </div>
      {value && (
        <Group>
          <Row onClick={busy ? undefined : () => onSave(null)} title="Більше не сюрприз" />
        </Group>
      )}
    </Sheet>
  );
}
