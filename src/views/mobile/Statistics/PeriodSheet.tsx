import { useState } from "react";
import { format } from "date-fns";
import { HiCheck } from "react-icons/hi2";

import { RowInput } from "../../../mobile/ui/Field";
import { Group, Row, Section } from "../../../mobile/ui/Group";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { PERIODS, type CustomRange, type PeriodKey } from "./statistics";

// Вибір періоду: готові варіанти, один день або свій діапазон двома датами.

const Check = () => <HiCheck size={20} color="var(--m-accent)" aria-label="Обрано" />;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  period: PeriodKey;
  custom: CustomRange;
  onPeriod: (key: PeriodKey) => void;
  onCustom: (range: CustomRange) => void;
}

export function PeriodSheet({ open, onOpenChange, period, custom, onPeriod, onCustom }: Props) {
  // Що натиснули тут: діапазон із двох однакових дат не має сам ставати «одним днем».
  const [mode, setMode] = useState<"day" | "range" | null>(null);
  const single = custom.from === custom.to;
  const isDay = period === "custom" && (mode ? mode === "day" : single);
  const isRange = period === "custom" && !isDay;
  const change = (next: boolean) => {
    if (!next) setMode(null);
    onOpenChange(next);
  };
  const today = format(new Date(), "yyyy-MM-dd");

  return (
    <Sheet
      open={open}
      onOpenChange={change}
      title="Період"
      hideCancel
      footer={
        <PrimaryButton type="button" onClick={() => change(false)}>
          Готово
        </PrimaryButton>
      }
    >
      <Group>
        {PERIODS.map((p) => (
          <Row
            key={p.key}
            title={p.label}
            trailing={period === p.key ? <Check /> : undefined}
            onClick={() => {
              onPeriod(p.key);
              change(false);
            }}
          />
        ))}
        {isDay ? (
          <Row
            title="Один день"
            trailing={
              <RowInput
                type="date"
                aria-label="Дата"
                autoFocus={mode === "day"}
                value={custom.from}
                onChange={(e) => e.target.value && onCustom({ from: e.target.value, to: e.target.value })}
              />
            }
          />
        ) : (
          <Row
            title="Один день"
            onClick={() => {
              setMode("day");
              const day = period === "custom" && single ? custom.from : today;
              onCustom({ from: day, to: day });
            }}
          />
        )}
        <Row
          title="Свій період"
          trailing={isRange ? <Check /> : undefined}
          onClick={() => {
            setMode("range");
            onPeriod("custom");
          }}
        />
      </Group>

      {isRange && (
        <Section caption="Діапазон">
          <Group>
            <Row
              title="Від"
              trailing={
                <RowInput
                  type="date"
                  aria-label="Початок періоду"
                  value={custom.from}
                  max={custom.to || undefined}
                  onChange={(e) => onCustom({ ...custom, from: e.target.value })}
                />
              }
            />
            <Row
              title="До"
              trailing={
                <RowInput
                  type="date"
                  aria-label="Кінець періоду"
                  value={custom.to}
                  min={custom.from || undefined}
                  onChange={(e) => onCustom({ ...custom, to: e.target.value })}
                />
              }
            />
          </Group>
        </Section>
      )}
    </Sheet>
  );
}
