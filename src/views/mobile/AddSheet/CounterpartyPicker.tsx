import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { HiCheck, HiPlus } from "react-icons/hi2";
import styled from "styled-components";

import type { Counterparty } from "../../../types";
import { getCpCategoriesApi } from "../../../services/apiCounterparties";
import { Sheet, PrimaryButton } from "../../../mobile/ui/Sheet";
import { Section, Group, Row } from "../../../mobile/ui/Group";
import { Footnote } from "../../../mobile/ui/Field";
import { SearchField } from "../../../mobile/ui/SearchField";
import { Segmented } from "../../../mobile/ui/Segmented";
import { useIsMobile } from "../../../hooks/useIsMobile";
import { CounterpartyTile } from "../../../mobile/counterpartyTile";
import { Chip, WrapRow } from "../../../mobile/ui/Chips";

// Вибір контрагента з тими ж групами, що й у старій формі: тип (магазини,
// інше, люди) → категорія контрагента → контрагенти. Зверху — часті.

export type CounterpartyType = "shop" | "person" | "other";

export interface NewCounterparty {
  name: string;
  type: CounterpartyType;
  category_id?: string;
}

const TYPE_CAPTION: Record<CounterpartyType, string> = {
  shop: "Магазини",
  other: "Інше",
  person: "Люди",
};

const Check = styled(HiCheck)`
  width: 20px;
  height: 20px;
  color: var(--m-accent);
`;

const NameInput = styled.input`
  flex: 1;
  width: 100%;
  min-width: 0;
  border: none;
  background: none;
  outline: none;
  font: inherit;
  font-size: 16px;
  color: var(--m-label);

  &::placeholder {
    color: var(--m-placeholder);
  }
`;

interface CounterpartyPickerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  counterparties: Counterparty[];
  /** Скільки разів контрагент траплявся в останніх операціях — для «Часті». */
  usage: Map<string, number>;
  /** Порядок груп: для витрати магазини перші, для боргу — люди. */
  typeOrder: CounterpartyType[];
  value: string;
  onSelect: (id: string) => void;
  onCreate: (data: NewCounterparty) => void;
  isCreating: boolean;
  /** Категорія, яку показати першою (частина назви), напр. комунальні послуги. */
  firstCategory?: string;
  /** «Не вказувати» — для необов'язкового поля. */
  onClear?: () => void;
}

export function CounterpartyPicker({
  open,
  onOpenChange,
  title,
  counterparties,
  usage,
  typeOrder,
  value,
  onSelect,
  onCreate,
  isCreating,
  firstCategory,
  onClear,
}: CounterpartyPickerProps) {
  const isMobile = useIsMobile();
  const [query, setQuery] = useState("");
  // Чернетка нового контрагента; null — показуємо список.
  const [draft, setDraft] = useState<NewCounterparty | null>(null);

  const { data: cpCategories = [] } = useQuery({
    queryKey: ["counterparty-categories"],
    queryFn: getCpCategoriesApi,
    enabled: open,
    staleTime: 5 * 60 * 1000,
  });
  const categoryOf = (cp: Counterparty) =>
    cpCategories.find((c) => c.id === cp.category_id);

  const q = query.trim().toLowerCase();
  const exists = counterparties.some((c) => c.name.toLowerCase() === q);

  // У борг дають людям: магазини й сервіси тут лише в пошуку, щоб не затуляли людей.
  const peopleOnly = typeOrder[0] === "person" && !q;

  const sections = useMemo(() => {
    const isFirst = (name: string) =>
      !!firstCategory && name.toLowerCase().includes(firstCategory);
    const byUsage = (a: Counterparty, b: Counterparty) =>
      (usage.get(b.id) || 0) - (usage.get(a.id) || 0) ||
      a.name.localeCompare(b.name);
    const matches = (cp: Counterparty) =>
      !q ||
      cp.name.toLowerCase().includes(q) ||
      !!cpCategories
        .find((c) => c.id === cp.category_id)
        ?.name.toLowerCase()
        .includes(q);
    const visible = counterparties.filter(matches);

    const result: { key: string; caption: string; items: Counterparty[] }[] =
      [];
    if (!q) {
      const frequent = visible
        .filter((cp) => usage.get(cp.id))
        .sort(byUsage)
        .slice(0, 5);
      // Людей кілька — вони й так усі на екрані, повторювати нема чого.
      const few = peopleOnly && visible.filter((cp) => cp.type === "person").length <= 5;
      if (frequent.length && !few)
        result.push({ key: "frequent", caption: "Часті", items: frequent });
    }
    for (const type of peopleOnly ? (["person"] as const) : typeOrder) {
      const ofType = visible.filter((cp) => (cp.type || "other") === type);
      const categories = cpCategories
        .filter((c) => c.type === type)
        .sort(
          (a, b) =>
            Number(isFirst(b.name)) - Number(isFirst(a.name)) ||
            a.name.localeCompare(b.name),
        );
      for (const category of categories) {
        const items = ofType
          .filter((cp) => cp.category_id === category.id)
          .sort(byUsage);
        if (items.length)
          result.push({ key: category.id, caption: category.name, items });
      }
      const rest = ofType
        .filter(
          (cp) =>
            !cp.category_id || !categories.some((c) => c.id === cp.category_id),
        )
        .sort(byUsage);
      if (rest.length)
        result.push({
          key: `type-${type}`,
          caption: TYPE_CAPTION[type],
          items: rest,
        });
    }
    return result;
  }, [counterparties, cpCategories, usage, typeOrder, q, peopleOnly, firstCategory]);

  const close = (next: boolean) => {
    if (!next) {
      setDraft(null);
      setQuery("");
    }
    onOpenChange(next);
  };

  const pick = (id: string) => {
    onSelect(id);
    close(false);
  };

  if (draft) {
    const draftCategories = cpCategories
      .filter((c) => c.type === draft.type)
      .sort((a, b) => a.name.localeCompare(b.name));
    return (
      <Sheet
        nested
        open={open}
        onOpenChange={close}
        onCancel={() => setDraft(null)}
        title="Новий контрагент"
        footer={
          <PrimaryButton
            type="button"
            disabled={!draft.name.trim() || isCreating}
            onClick={() => {
              onCreate({ ...draft, name: draft.name.trim() });
              setDraft(null);
              setQuery("");
            }}
          >
            {isCreating ? "Додаємо…" : "Додати"}
          </PrimaryButton>
        }
      >
        <Group>
          <Row
            title={
              <NameInput
                type="text"
                autoFocus={!isMobile}
                aria-label="Назва контрагента"
                placeholder="Назва"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
            }
          />
        </Group>
        <Segmented
          label="Тип контрагента"
          value={draft.type}
          onChange={(type) =>
            setDraft({ ...draft, type, category_id: undefined })
          }
          options={[
            { value: "shop", label: "Магазин" },
            { value: "person", label: "Людина" },
            { value: "other", label: "Інше" },
          ]}
        />
        {draftCategories.length > 0 && (
          <Section caption="Категорія">
            <WrapRow role="group" aria-label="Категорія контрагента">
              {draftCategories.map((c) => (
                <Chip
                  key={c.id}
                  type="button"
                  $active={draft.category_id === c.id}
                  aria-pressed={draft.category_id === c.id}
                  onClick={() =>
                    setDraft({
                      ...draft,
                      category_id:
                        draft.category_id === c.id ? undefined : c.id,
                    })
                  }
                >
                  {c.name}
                </Chip>
              ))}
            </WrapRow>
          </Section>
        )}
      </Sheet>
    );
  }

  return (
    <Sheet nested open={open} onOpenChange={close} title={title}>
      <SearchField
        value={query}
        onChange={setQuery}
        label="Пошук контрагента"
      />
      {!q && (
        <Group>
          <Row
            onClick={() => setDraft({ name: "", type: typeOrder[0] })}
            title={peopleOnly ? "Нова людина" : "Новий контрагент"}
            leading={<HiPlus size={20} color="var(--m-accent)" aria-hidden="true" />}
          />
        </Group>
      )}
      {onClear && !q && value && (
        <Group>
          <Row
            onClick={() => {
              onClear();
              close(false);
            }}
            title="Не вказувати"
          />
        </Group>
      )}
      {sections.map((section) => (
        <Section key={section.key} caption={section.caption}>
          <Group>
            {section.items.map((cp) => (
              <Row
                key={cp.id}
                onClick={() => pick(cp.id)}
                leading={<CounterpartyTile cp={cp} category={categoryOf(cp)} />}
                title={cp.name}
                trailing={
                  cp.id === value ? <Check aria-label="Обрано" /> : undefined
                }
              />
            ))}
          </Group>
        </Section>
      ))}
      {/* Після збігів: Enter у пошуку бере наявного, а не створює ще одного. */}
      {q && !exists && (
        <Group>
          <Row
            onClick={() => setDraft({ name: query.trim(), type: typeOrder[0] })}
            title={`Додати «${query.trim()}»`}
          />
        </Group>
      )}
      {peopleOnly && <Footnote>Магазин чи компанію знайдіть за назвою в пошуку.</Footnote>}
    </Sheet>
  );
}
