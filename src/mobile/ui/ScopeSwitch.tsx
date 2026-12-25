import { useRef, useState } from "react";
import { HiCheck, HiOutlineUsers } from "react-icons/hi2";
import styled from "styled-components";

import { desk } from "../../desktop/pane";
import { Popover, PopoverItem, PopoverList } from "../../desktop/Popover";
import { useIsMobile } from "../../hooks/useIsMobile";
import { setMoneyScope, useMoneyScope, type MoneyScope } from "../../hooks/useMoneyScope";
import { AvatarBadge, AvatarFace } from "./Avatar";
import { Group, Row } from "./Group";
import { Segment, Track } from "./Segmented";
import { Sheet } from "./Sheet";
import { useRoving } from "./keyboard";

const Wrap = styled.div`
  position: relative;
  flex-shrink: 0;
`;

const Person = styled(Segment)`
  display: grid;
  place-items: center;
  min-width: 34px;
  max-width: 92px;

  span {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .initial {
    display: none;
  }

  /* На вузькому телефоні поруч із заголовком імʼя не вміщується: лишається літера. */
  @media (max-width: 389px) {
    .name {
      display: none;
    }
    .initial {
      display: grid;
      place-items: center;
      width: 24px;
      height: 24px;
      overflow: visible;
    }
  }

  ${desk} {
    max-width: 140px;
    padding: 0 10px;
  }
`;

const Who = styled.span`
  display: flex;
  align-items: center;
  gap: 8px;
`;

interface ScopeSwitchProps {
  /** Наприклад, зняти фільтр за рахунками, яких у новому наборі немає. */
  onSwitch?: () => void;
  /** false — лише «Сімʼя / Моє»: особисті ліміти іншої людини не показуємо. */
  withPeople?: boolean;
}

/** «Сімʼя / Моє / людина». Не показується дитині й тому, хто в родині один. */
export function ScopeSwitch({ onSwitch, withPeople = true }: ScopeSwitchProps) {
  const { canSwitch, scope: current, person, people } = useMoneyScope();
  const isMobile = useIsMobile();
  const roving = useRoving<HTMLDivElement>(true);
  const wrap = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  if (!canSwitch) return null;

  const scope = !withPeople && person ? "family" : current;
  const pick = (value: MoneyScope) => {
    setOpen(false);
    if (value === scope) return;
    setMoneyScope(value);
    onSwitch?.();
  };
  const single = people.length === 1 ? people[0] : undefined;
  const shown = person ?? single;

  return (
    <Wrap ref={wrap} data-toolbar="">
      <Track {...roving} $count={withPeople ? 3 : 2} role="group" aria-label="Чиї гроші показувати">
        <Segment type="button" $active={scope === "family"} aria-pressed={scope === "family"} onClick={() => pick("family")}>
          Сімʼя
        </Segment>
        <Segment type="button" $active={scope === "mine"} aria-pressed={scope === "mine"} onClick={() => pick("mine")}>
          Моє
        </Segment>
        {withPeople && (
          <Person
            type="button"
            $active={!!person}
            aria-pressed={!!person}
            aria-label={person ? `Гроші людини: ${person.name}` : single ? `Гроші людини: ${single.name}` : "Гроші іншої людини"}
            aria-haspopup={single ? undefined : "dialog"}
            aria-expanded={single ? undefined : open}
            onClick={() => (single ? pick(single.id) : setOpen((v) => !v))}
          >
            {shown ? (
              <>
                <span className="name">{shown.name}</span>
                <span className="initial" aria-hidden="true">
                  <AvatarFace person={shown} />
                </span>
              </>
            ) : (
              <HiOutlineUsers size={18} aria-hidden="true" />
            )}
          </Person>
        )}
      </Track>
      {isMobile ? (
        <Sheet open={open} onOpenChange={setOpen} title="Чиї гроші показати">
          <Group>
            {people.map((p) => (
              <Row
                key={p.id}
                onClick={() => pick(p.id)}
                leading={
                  <AvatarBadge aria-hidden="true">
                    <AvatarFace person={p} />
                  </AvatarBadge>
                }
                title={p.name}
                trailing={p.id === person?.id ? <HiCheck size={20} color="var(--m-accent)" aria-label="Обрано" /> : undefined}
              />
            ))}
          </Group>
        </Sheet>
      ) : (
        <Popover open={open} onClose={() => setOpen(false)} anchor={wrap} label="Чиї гроші показати" align="right" width={200}>
          <PopoverList>
            {people.map((p) => (
              <PopoverItem key={p.id} aria-pressed={p.id === person?.id} onClick={() => pick(p.id)}>
                <Who>
                  <AvatarBadge $size={24} aria-hidden="true">
                    <AvatarFace person={p} />
                  </AvatarBadge>
                  {p.name}
                </Who>
                {p.id === person?.id && <HiCheck size={16} aria-hidden="true" />}
              </PopoverItem>
            ))}
          </PopoverList>
        </Popover>
      )}
    </Wrap>
  );
}
