import { useState } from "react";

import { useSaveReminderSettings } from "../../../hooks/Reminders/useReminders";
import { ConfirmSheet } from "../../../mobile/ui/ConfirmSheet";
import { Switch } from "../../../mobile/ui/Field";
import { Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import type { ReminderSettings as Settings } from "../../../services/apiReminders";

// Про що нагадувати самим і чи писати в Telegram. Зберігається одразу.

const KINDS: { key: "warranty" | "insurance" | "service" | "utility"; label: string; hint: string }[] = [
  { key: "warranty", label: "Гарантія", hint: "За місяць до кінця" },
  { key: "insurance", label: "Страховка авто", hint: "За місяць до кінця" },
  { key: "service", label: "Планове ТО", hint: "За 2 тижні або за 1000 км" },
  { key: "utility", label: "Показники лічильників", hint: "Щомісяця, доки не внесете" },
];
const DAYS = [1, 5, 10, 15, 20, 25, 28, 31];
const dayLabel = (day: number) => (day === 31 ? "Останній день місяця" : `${day} числа`);

export function ReminderSettings({ settings }: { settings: Settings }) {
  const save = useSaveReminderSettings();
  const [pickingDay, setPickingDay] = useState(false);
  const set = (change: Partial<Settings>) => save.mutate({ ...settings, ...change });

  return (
    <>
      <Section title="Про що нагадувати">
        <Group>
          {KINDS.map((kind) => (
            <Row
              key={kind.key}
              title={kind.label}
              subtitle={kind.hint}
              trailing={<Switch label={kind.label} checked={settings[kind.key]} onChange={(on) => set({ [kind.key]: on })} />}
            />
          ))}
          {settings.utility && (
            <Row onClick={() => setPickingDay(true)} title="Знімати показники" trailing={<Meta>{dayLabel(settings.utility_day)}</Meta>} chevron />
          )}
        </Group>
      </Section>
      <Section title="Куди писати">
        <Group>
          <Row to="/settings/notifications" title="Сповіщення на телефон" subtitle="На екран блокування" chevron />
          {settings.telegram_linked ? (
            <Row
              title="Telegram"
              subtitle="Одне повідомлення вранці, коли є про що"
              wrapSubtitle
              trailing={<Switch label="Telegram" checked={settings.telegram} onChange={(on) => set({ telegram: on })} />}
            />
          ) : (
            <Row
              to="/settings/integrations"
              title="Підключити Telegram"
              subtitle="Під нагадуванням буде кнопка «Сплачено»"
              wrapSubtitle
              chevron
            />
          )}
        </Group>
      </Section>

      <ConfirmSheet
        open={pickingDay}
        onOpenChange={setPickingDay}
        message="Коли знімати показники"
        actions={DAYS.map((day) => ({
          label: day === settings.utility_day ? `✓ ${dayLabel(day)}` : dayLabel(day),
          onSelect: () => set({ utility_day: day }),
        }))}
      />
    </>
  );
}
