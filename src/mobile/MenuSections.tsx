import { useState, type ReactNode } from "react";
import toast from "react-hot-toast";
import { TbPin, TbPinFilled } from "react-icons/tb";
import {
  HiOutlineBell,
  HiOutlineBolt,
  HiOutlineBookmark,
  HiOutlineCalendarDays,
  HiOutlineChartBar,
  HiOutlineChartPie,
  HiOutlineCheckCircle,
  HiOutlineCube,
  HiOutlineFlag,
  HiOutlineGift,
  HiOutlineLightBulb,
  HiOutlineBanknotes,
  HiOutlineUsers,
} from "react-icons/hi2";
import styled from "styled-components";

import { useSettings } from "../context/SettingsContext";
import type { MenuLayout } from "../services/apiSettings";
import { MAX_PINNED } from "./menuLayout";
import { Footnote, Switch } from "./ui/Field";
import { Group, Row, Section } from "./ui/Group";
import { Sheet, SheetTextButton } from "./ui/Sheet";
import { Tile } from "./ui/Tile";

// «Розділи меню»: що показувати й що закріпити вгорі. Одне налаштування для телефону й ПК.

const SECTIONS: { caption?: string; items: { to: string; label: string; icon: ReactNode }[] }[] = [
  {
    items: [
      { to: "/statistics", label: "Статистика", icon: <HiOutlineChartBar size={18} /> },
      { to: "/budgets", label: "Бюджети", icon: <HiOutlineChartPie size={18} /> },
      { to: "/payments", label: "Платежі", icon: <HiOutlineCalendarDays size={18} /> },
      { to: "/advice", label: "Поради", icon: <HiOutlineLightBulb size={18} /> },
      { to: "/templates", label: "Шаблони", icon: <HiOutlineBookmark size={18} /> },
    ],
  },
  {
    caption: "Сімʼя",
    items: [
      { to: "/goals", label: "Цілі", icon: <HiOutlineFlag size={18} /> },
      { to: "/debts", label: "Борги", icon: <HiOutlineUsers size={18} /> },
      { to: "/loans", label: "Кредити", icon: <HiOutlineBanknotes size={18} /> },
      { to: "/shopping", label: "Покупки", icon: <HiOutlineCheckCircle size={18} /> },
      { to: "/wishlist", label: "Вішліст", icon: <HiOutlineGift size={18} /> },
    ],
  },
  {
    caption: "Дім",
    items: [
      { to: "/assets", label: "Активи", icon: <HiOutlineCube size={18} /> },
      { to: "/utility", label: "Комуналка", icon: <HiOutlineBolt size={18} /> },
      { to: "/reminders", label: "Нагадування", icon: <HiOutlineBell size={18} /> },
    ],
  },
];

const Pin = styled.button<{ $on: boolean }>`
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  margin: -6px 4px -6px 0;
  padding: 0;
  border: none;
  border-radius: 12px;
  background: none;
  color: ${(p) => (p.$on ? "var(--m-accent)" : "var(--m-label-2)")};
  cursor: pointer;

  &:disabled {
    opacity: 0.35;
    cursor: default;
  }
`;

const Controls = styled.span`
  display: flex;
  align-items: center;
`;

interface Props {
  onClose: () => void;
}

export function MenuSectionsSheet({ onClose }: Props) {
  const { menu, updateSettings } = useSettings();
  const [draft, setDraft] = useState<MenuLayout>(menu ?? { pinned: [], hidden: [] });
  const [saving, setSaving] = useState(false);
  const { pinned, hidden } = draft;

  const without = (list: string[], to: string) => list.filter((item) => item !== to);
  const togglePin = (to: string) =>
    setDraft({ ...draft, pinned: pinned.includes(to) ? without(pinned, to) : [...pinned, to] });
  // Прибраний розділ закріпленим бути не може.
  const toggleShown = (to: string) =>
    setDraft(hidden.includes(to) ? { pinned, hidden: without(hidden, to) } : { pinned: without(pinned, to), hidden: [...hidden, to] });

  const save = async () => {
    setSaving(true);
    try {
      await updateSettings({ menu: draft });
      onClose();
    } catch {
      toast.error("Не вдалося зберегти розділи");
      setSaving(false);
    }
  };

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title="Розділи меню"
      trailing={
        <SheetTextButton type="button" $bold disabled={saving} onClick={save}>
          Готово
        </SheetTextButton>
      }
    >
      <Footnote>
        Шпилька ставить розділ угорі, до трьох. Вимкнений зникає лише з меню: дані й нагадування лишаються.
      </Footnote>
      {SECTIONS.map((section, index) => (
        <Section key={index} caption={section.caption}>
          <Group>
            {section.items.map(({ to, label, icon }) => {
              const isPinned = pinned.includes(to);
              const shown = !hidden.includes(to);
              return (
                <Row
                  key={to}
                  leading={<Tile icon={icon} tint="gray" size={30} />}
                  title={label}
                  trailing={
                    <Controls>
                      <Pin
                        type="button"
                        $on={isPinned}
                        aria-pressed={isPinned}
                        aria-label={`Закріпити: ${label}`}
                        disabled={!shown || (!isPinned && pinned.length >= MAX_PINNED)}
                        onClick={() => togglePin(to)}
                      >
                        {isPinned ? <TbPinFilled size={21} aria-hidden="true" /> : <TbPin size={21} aria-hidden="true" />}
                      </Pin>
                      <Switch label={`Показувати: ${label}`} checked={shown} onChange={() => toggleShown(to)} />
                    </Controls>
                  }
                />
              );
            })}
          </Group>
        </Section>
      ))}
    </Sheet>
  );
}
