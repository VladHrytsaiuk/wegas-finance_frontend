import { useMemo, useRef, useState } from "react";
import { HiCheck } from "react-icons/hi2";

import { RowInput } from "../mobile/ui/Field";
import { Group, Meta, Row, Section } from "../mobile/ui/Group";
import { PrimaryButton, Sheet, SheetTextButton } from "../mobile/ui/Sheet";
import type { Account } from "../services/apiAccounts";
import type { UserProfile } from "../services/apiUsers";
import type { Category, Counterparty } from "../types";
import { MultiPickSheet, type PickOption } from "../views/mobile/Settings/MultiPickSheet";
import { categoryPickOptions, counterpartyPickOptions } from "../views/mobile/Settings/pickOptions";
import { byAccountSection } from "../mobile/accountSection";
import { useBanks } from "../hooks/useBanks";
import { accountBank } from "../mobile/accountBank";
import { AccountTile } from "../mobile/accountTile";
import { EMPTY_FILTERS, SORTS, type OperationFilters } from "./operationFilters";
import { numberField } from "../mobile/numberField";

// Рідші фільтри операцій в одному діалозі. Зміни застосовуються одразу.

type Pick = "accounts" | "categories" | "counterparties";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: OperationFilters;
  onChange: (value: OperationFilters) => void;
  accounts: Account[];
  users: UserProfile[];
  meId?: string;
  categories: Category[];
  counterparties: Counterparty[];
}

const AmountRow = ({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) => (
  <Row
    title={label}
    trailing={<RowInput inputMode="decimal" aria-label={`Сума ${label.toLowerCase()}`} placeholder="Будь-яка…" {...numberField(value, onChange)} />}
  />
);

export function OperationsFilterSheet({
  open,
  onOpenChange,
  value: initial,
  onChange,
  accounts,
  users,
  meId,
  categories,
  counterparties,
}: Props) {
  const [pick, setPick] = useState<Pick | null>(null);
  const banks = useBanks();
  // Адреса оновлюється з невеликою затримкою; поля пишуть у чернетку, щоб не губити символів.
  const [value, setValue] = useState(initial);
  const latest = useRef(initial);
  const patch = (next: Partial<OperationFilters>) => {
    latest.current = { ...latest.current, ...next };
    setValue(latest.current);
    onChange(latest.current);
  };

  const options = useMemo<Record<Pick, { title: string; all: string; options: PickOption[] }>>(
    () => ({
      accounts: {
        title: "Рахунки",
        all: "Усі",
        options: byAccountSection(accounts.filter((a) => !(a as { is_group?: boolean }).is_group)).flatMap(({ caption, list }) =>
          // Свої рахунки вгорі розділу.
          [...list.filter((a) => a.user_id === meId), ...list.filter((a) => a.user_id !== meId)].map((a) => {
            const owner = a.user_id !== meId ? users.find((u) => u.id === a.user_id)?.name : undefined;
            return {
              id: a.id,
              label: [a.name, accountBank(a, banks), owner].filter(Boolean).join(" · "),
              leading: <AccountTile account={a} size={30} />,
              section: caption,
            };
          }),
        ),
      },
      categories: { title: "Категорії", all: "Усі", options: categoryPickOptions(categories) },
      counterparties: { title: "Контрагенти", all: "Усі", options: counterpartyPickOptions(counterparties) },
    }),
    [accounts, categories, counterparties, meId, users, banks],
  );

  const summary = (key: Pick) => {
    const ids = value[key];
    if (ids.length === 0) return options[key].all;
    if (ids.length === 1) return options[key].options.find((o) => o.id === ids[0])?.label ?? "1";
    return `Обрано ${ids.length}`;
  };
  const dirty = JSON.stringify(value) !== JSON.stringify(EMPTY_FILTERS);

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Фільтри"
      hideCancel
      trailing={
        dirty ? (
          <SheetTextButton type="button" onClick={() => patch(EMPTY_FILTERS)}>
            Скинути
          </SheetTextButton>
        ) : undefined
      }
      footer={
        <PrimaryButton type="button" onClick={() => onOpenChange(false)}>
          Готово
        </PrimaryButton>
      }
    >
      <Group>
        {(["accounts", "categories", "counterparties"] as Pick[]).map((key) => (
          <Row key={key} onClick={() => setPick(key)} title={options[key].title} trailing={<Meta>{summary(key)}</Meta>} chevron />
        ))}
      </Group>
      <Section caption="Сума">
        <Group>
          <AmountRow label="Від" value={value.min} onChange={(min) => patch({ min })} />
          <AmountRow label="До" value={value.max} onChange={(max) => patch({ max })} />
        </Group>
      </Section>
      <Section caption="Порядок">
        <Group>
          {SORTS.map((s) => (
            <Row
              key={s.value}
              title={s.label}
              onClick={() => patch({ sort: s.value })}
              trailing={value.sort === s.value ? <HiCheck size={18} color="var(--m-accent)" aria-label="Обрано" /> : undefined}
            />
          ))}
        </Group>
      </Section>

      {pick && (
        <MultiPickSheet
          open
          onOpenChange={(next) => !next && setPick(null)}
          title={options[pick].title}
          options={options[pick].options}
          value={value[pick]}
          onChange={(ids) => patch({ [pick]: ids })}
        />
      )}
    </Sheet>
  );
}
