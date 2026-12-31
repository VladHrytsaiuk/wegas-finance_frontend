import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { HiCheck, HiOutlineCog6Tooth, HiOutlineEnvelope, HiPlus } from "react-icons/hi2";
import styled from "styled-components";

import { Block, Column, Columns } from "../../../desktop/Board";
import { QuietButton } from "../../../desktop/QuietButton";
import { useFinishReminder, useReminders } from "../../../hooks/Reminders/useReminders";
import { useIsMobile } from "../../../hooks/useIsMobile";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { Empty } from "../../../mobile/ui/Empty";
import { Group, Row, Section } from "../../../mobile/ui/Group";
import { ScreenState } from "../../../mobile/ui/Loader";
import { NavBar, NavButton } from "../../../mobile/ui/NavBar";
import { Body, Page } from "../../../mobile/ui/Page";
import { RowLine } from "../../../mobile/ui/RowLine";
import { LargeTitle } from "../../../mobile/ui/Screen";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { Tile } from "../../../mobile/ui/Tile";
import type { ReminderItem } from "../../../services/apiReminders";
import { templateRepeatLabel } from "../Templates/templates";
import { isLetter, LETTER_SEALED, letterCame } from "./letter";
import { LetterSheet } from "./LetterSheet";
import { REMINDER_ICONS } from "./reminders";
import { ReminderSettings } from "./ReminderSettings";
import { ReminderSheet } from "./ReminderSheet";

// Нагадування: що треба зробити зараз і що буде згодом. Гарантії, страховка,
// ТО й показники беруться з активів і комуналки, решту людина додає сама.

const Done = styled.button.attrs({ type: "button" })`
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: none;
  background: none;
  color: transparent;
  cursor: pointer;

  span {
    display: grid;
    place-items: center;
    width: 26px;
    height: 26px;
    box-sizing: border-box;
    border: 1.5px solid var(--m-label-3);
    border-radius: 50%;
  }

  @media (hover: hover) {
    &:hover span {
      border-color: var(--m-accent);
      color: var(--m-accent);
    }
  }

  &:active span {
    border-color: var(--m-accent);
    background: var(--m-accent);
    color: var(--m-on-accent);
  }
`;

const HeadActions = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

export default function MobileReminders() {
  usePageTitle("Нагадування");
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { items, settings, isLoading, isSuccess } = useReminders();
  const finish = useFinishReminder();
  const [editing, setEditing] = useState<ReminderItem | "new" | null>(null);
  const [configuring, setConfiguring] = useState(false);

  const now = items.filter((i) => i.active);
  const later = items.filter((i) => !i.active);

  const row = (item: ReminderItem) => {
    // Без кола «Виконано»: випадковий дотик сховав би лист назавжди.
    if (isLetter(item)) {
      const came = letterCame(item);
      return (
        <RowLine key={item.key}>
          <Row
            onClick={() => setEditing(item)}
            leading={<Tile icon={<HiOutlineEnvelope size={20} />} tint={came ? "yellow" : "gray"} />}
            title={item.title}
            subtitle={came ? "Твій лист повернувся, відкрий його" : LETTER_SEALED}
            wrapSubtitle
            chevron
          />
        </RowLine>
      );
    }
    // Число не відривається від свого слова: «6 січня», «12 днів».
    const text = item.text.replace(/(\d) (?=\p{L})/gu, "$1\u00a0");
    const details = [text, item.repeat && templateRepeatLabel(item.repeat).toLowerCase(), item.note].filter(Boolean).join(", ");
    return (
      <RowLine key={item.key}>
        <Row
          {...(item.id ? { onClick: () => setEditing(item) } : { to: item.link })}
          leading={<Tile icon={REMINDER_ICONS[item.kind]} tint={item.active ? (item.days < 0 ? "orange" : "yellow") : "gray"} />}
          title={item.title}
          subtitle={details}
          wrapSubtitle
        />
        {/* Те, що буде за пів року, виконувати ще нема чого. */}
        {(item.active || item.id) && (
          <Done aria-label={item.id || item.template_id ? `Виконано: ${item.title}` : `Більше не нагадувати: ${item.title}`} onClick={() => finish.mutate(item)}>
            <span>
              <HiCheck size={16} aria-hidden="true" />
            </span>
          </Done>
        )}
      </RowLine>
    );
  };

  const lists = (
    <>
      {isLoading && <ScreenState loading />}
      {now.length > 0 && (
        <Section title="Зараз">
          <Group>{now.map(row)}</Group>
        </Section>
      )}
      {later.length > 0 && (
        <Section title="Згодом">
          <Group>{later.map(row)}</Group>
        </Section>
      )}
      {isSuccess && items.length === 0 && (
        <Empty pose="tykho" title="Усе тихо" action={settings ? { label: "Додати нагадування", onClick: () => setEditing("new") } : undefined}>
          {settings
            ? "Гасик спить: нагадувати нема про що. Строки гарантій, страховки, ТО й показників зʼявляться самі, а податок чи візит можна додати власноруч."
            : "Нагадування запрацюють після оновлення сервера."}
        </Empty>
      )}
    </>
  );

  return (
    <Page>
      {isMobile && (
        <NavBar
          backLabel="Ще"
          onBack={() => navigate("/more")}
          trailing={
            settings && (
              <>
                <NavButton type="button" aria-label="Налаштування нагадувань" onClick={() => setConfiguring(true)}>
                  <HiOutlineCog6Tooth size={24} aria-hidden="true" />
                </NavButton>
                <NavButton type="button" aria-label="Нове нагадування" onClick={() => setEditing("new")}>
                  <HiPlus size={24} aria-hidden="true" />
                </NavButton>
              </>
            )
          }
        />
      )}
      {isMobile ? (
        <Body>
          <LargeTitle title="Нагадування" />
          {lists}
        </Body>
      ) : (
        <Columns>
          <Column style={settings ? undefined : { gridColumn: "1 / -1" }}>
            <Block $fill={items.length === 0}>
              <LargeTitle
                title="Нагадування"
                trailing={
                  settings && (
                    <HeadActions>
                      <QuietButton onClick={() => setEditing("new")}>
                        <HiPlus size={18} aria-hidden="true" />
                        Додати
                      </QuietButton>
                    </HeadActions>
                  )
                }
              />
              {lists}
            </Block>
          </Column>
          {settings && (
            <Column>
              <Block>
                <ReminderSettings settings={settings} />
              </Block>
            </Column>
          )}
        </Columns>
      )}

      {editing &&
        (editing !== "new" && isLetter(editing) ? (
          <LetterSheet item={editing} onClose={() => setEditing(null)} />
        ) : (
          <ReminderSheet item={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />
        ))}
      {settings && isMobile && (
        <Sheet
          open={configuring}
          onOpenChange={setConfiguring}
          title="Налаштування"
          hideCancel
          footer={
            <PrimaryButton type="button" onClick={() => setConfiguring(false)}>
              Готово
            </PrimaryButton>
          }
        >
          <ReminderSettings settings={settings} />
        </Sheet>
      )}
    </Page>
  );
}
