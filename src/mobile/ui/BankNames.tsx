import { useState } from "react";
import { HiPlus } from "react-icons/hi2";

import type { BankName, UnknownBankName } from "../../services/apiCounterpartyNames";
import { operationsText, type NamesDraft } from "../bankNames";
import { matches } from "../search";
import { Footnote } from "./Field";
import { Group, Meta, Row, Section } from "./Group";
import { SearchField } from "./SearchField";
import { Sheet, SheetTextButton } from "./Sheet";

// «Як пише банк» у формі контрагента: назви, за якими його впізнають в операціях. Зміни
// записуються разом із формою.

interface Props {
  saved: BankName[];
  /** Назви з банку, які ще нічиї; у загальному довіднику їх немає. */
  unknown?: UnknownBankName[];
  draft: NamesDraft;
  onChange: (draft: NamesDraft) => void;
  hint: string;
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function BankNames({ saved, unknown = [], draft, onChange, hint }: Props) {
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState("");
  const typed = query.trim().replace(/\s+/g, " ");
  const kept = saved.filter((n) => !draft.removed.includes(n.id));
  const taken = (name: string) => draft.added.some((n) => same(n, name)) || kept.some((n) => same(n.name, name));
  const free = unknown.filter((n) => !taken(n.name));
  const similar = free.filter((n) => n.similar).slice(0, 3);
  const found = free.filter((n) => matches(n.name, typed)).slice(0, 60);

  const add = (name: string) => {
    const back = saved.find((n) => same(n.name, name));
    if (back) onChange({ ...draft, removed: draft.removed.filter((id) => id !== back.id) });
    else if (!taken(name)) onChange({ ...draft, added: [...draft.added, name] });
    setQuery("");
    setAdding(false);
  };

  const plus = <HiPlus size={20} color="var(--m-accent)" aria-hidden="true" />;
  const option = (n: UnknownBankName) => (
    <Row key={n.name} onClick={() => add(n.name)} leading={plus} title={n.name} trailing={<Meta>{operationsText(n.count)}</Meta>} />
  );

  return (
    <Section caption="Як пише банк">
      <Group>
        {kept.map((n) =>
          n.shared ? (
            <Row key={n.id} title={n.name} trailing={<Meta>Спільна</Meta>} />
          ) : (
            <Row
              key={n.id}
              title={n.name}
              label={`Прибрати назву ${n.name}`}
              trailing={<Meta>Прибрати</Meta>}
              onClick={() => onChange({ ...draft, removed: [...draft.removed, n.id] })}
            />
          ),
        )}
        {draft.added.map((name) => (
          <Row
            key={name}
            title={name}
            label={`Прибрати назву ${name}`}
            trailing={<Meta>Прибрати</Meta>}
            onClick={() => onChange({ ...draft, added: draft.added.filter((n) => n !== name) })}
          />
        ))}
        {similar.map((n) => (
          <Row
            key={n.name}
            onClick={() => add(n.name)}
            leading={plus}
            title={`Це теж «${n.name}»?`}
            subtitle={`${operationsText(n.count)} без контрагента`}
          />
        ))}
        <Row onClick={() => setAdding(true)} leading={similar.length ? undefined : plus} title={similar.length ? "Інша назва" : "Додати назву"} chevron={similar.length > 0} />
      </Group>
      <Footnote>{hint}</Footnote>

      <Sheet
        nested
        open={adding}
        onOpenChange={(open) => {
          setAdding(open);
          if (!open) setQuery("");
        }}
        title="Як пише банк"
        hideCancel
        trailing={
          <SheetTextButton type="button" $bold onClick={() => setAdding(false)}>
            Готово
          </SheetTextButton>
        }
      >
        <SearchField value={query} onChange={setQuery} label="Назва з виписки" />
        {typed.length > 1 && !found.some((n) => same(n.name, typed)) && !taken(typed) && (
          <Group>
            <Row onClick={() => add(typed)} leading={plus} title={`Додати «${typed}»`} />
          </Group>
        )}
        {found.length > 0 && (
          <Section caption="В операціях без контрагента">
            <Group>{found.map(option)}</Group>
          </Section>
        )}
        {!found.length && !typed && <Footnote>Впишіть назву так, як вона стоїть у виписці чи застосунку банку.</Footnote>}
      </Sheet>
    </Section>
  );
}
