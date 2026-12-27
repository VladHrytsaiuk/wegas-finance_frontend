import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { HiCheck, HiPlus } from "react-icons/hi2";
import styled from "styled-components";

import type { Counterparty } from "../../../types";
import { getCpCategoriesApi } from "../../../services/apiCounterparties";
import { Sheet, PrimaryButton } from "../../../mobile/ui/Sheet";
import { Section, Group, Indent, Meta, Row } from "../../../mobile/ui/Group";
import { Footnote } from "../../../mobile/ui/Field";
import { matches, startsWith } from "../../../mobile/search";
import { SearchField } from "../../../mobile/ui/SearchField";
import { Segmented } from "../../../mobile/ui/Segmented";
import { Tile } from "../../../mobile/ui/Tile";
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
  /** На кого схожа назва в банку: пропонуємо, але самі не ставимо. */
  guess?: string;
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
  guess,
}: CounterpartyPickerProps) {
  const isMobile = useIsMobile();
  const [query, setQuery] = useState("");
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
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
    const isFirst = (name: string) => !!firstCategory && name.toLowerCase().includes(firstCategory);
    const byUsage = (a: Counterparty, b: Counterparty) => (usage.get(b.id) || 0) - (usage.get(a.id) || 0) || a.name.localeCompare(b.name, "uk");
    const types = peopleOnly ? (["person"] as const) : typeOrder;
    return types.flatMap((type) => {
      const ofType = counterparties.filter((cp) => (cp.type || "other") === type);
      const groups = cpCategories
        .filter((c) => c.type === type)
        .sort((a, b) => Number(isFirst(b.name)) - Number(isFirst(a.name)) || a.name.localeCompare(b.name, "uk"))
        .map((c) => ({ key: c.id, title: c.name, items: ofType.filter((cp) => cp.category_id === c.id).sort(byUsage) }));
      const known = new Set(groups.map((g) => g.key));
      const rest = ofType.filter((cp) => !cp.category_id || !known.has(cp.category_id)).sort(byUsage);
      const list = [...groups, { key: `rest-${type}`, title: groups.some((g) => g.items.length) ? "Без категорії" : "", items: rest }].filter((g) => g.items.length > 0);
      return list.length ? [{ type, groups: list }] : [];
    });
  }, [counterparties, cpCategories, usage, typeOrder, peopleOnly, firstCategory]);

  const frequent = useMemo(() => {
    const list = counterparties
      .filter((cp) => usage.get(cp.id))
      .sort((a, b) => (usage.get(b.id) || 0) - (usage.get(a.id) || 0) || a.name.localeCompare(b.name, "uk"));
    // Людей кілька — вони й так усі на екрані, повторювати нема чого.
    const few = peopleOnly && counterparties.filter((cp) => cp.type === "person").length <= 5;
    return few ? [] : list.slice(0, 6);
  }, [counterparties, usage, peopleOnly]);

  // Пошук дає один список: спершу ті, чия назва так починається, далі частіші.
  const found = useMemo(() => {
    if (!q) return [];
    const group = (cp: Counterparty) => cpCategories.find((c) => c.id === cp.category_id)?.name ?? "";
    const rank = (cp: Counterparty) => (startsWith(cp.name, q) ? 0 : matches(cp.name, q) ? 1 : 2);
    return counterparties
      .filter((cp) => matches(`${cp.name} ${group(cp)}`, q))
      .sort((a, b) => rank(a) - rank(b) || (usage.get(b.id) || 0) - (usage.get(a.id) || 0) || a.name.localeCompare(b.name, "uk"));
  }, [counterparties, cpCategories, usage, q]);

  const close = (next: boolean) => {
    if (!next) {
      setDraft(null);
      setQuery("");
      setToggled({});
    }
    onOpenChange(next);
  };

  const guessed = counterparties.find((cp) => cp.id === guess && cp.id !== value);

  const pick = (id: string) => {
    onSelect(id);
    close(false);
  };

  const fold = counterparties.length > 12;
  const row = (cp: Counterparty, withGroup: boolean, nested = false) => {
    const tile = <CounterpartyTile cp={cp} category={categoryOf(cp)} />;
    return (
      <Row
        key={cp.id}
        onClick={() => pick(cp.id)}
        leading={nested ? <Indent>{tile}</Indent> : tile}
        title={cp.name}
        subtitle={withGroup ? categoryOf(cp)?.name : undefined}
        trailing={cp.id === value ? <Check aria-label="Обрано" /> : undefined}
      />
    );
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
      {q ? (
        found.length > 0 && <Group>{found.map((cp) => row(cp, true))}</Group>
      ) : (
        <>
          {guessed && (
            <Section caption="Схоже за назвою в банку">
              <Group>{row(guessed, true)}</Group>
            </Section>
          )}
          {frequent.length > 0 && (
            <Section caption="Часті">
              <Group>{frequent.map((cp) => row(cp, true))}</Group>
            </Section>
          )}
          {sections.map(({ type, groups }) => (
            <Section key={type} caption={TYPE_CAPTION[type]}>
              <Group>
                {groups.flatMap(({ key, title: name, items }) => {
                  // Нема чого згортати: людей і коротких списків видно одразу.
                  if (!name || !fold) return items.map((cp) => row(cp, !!name));
                  const unfolded = toggled[key] ?? (items.some((cp) => cp.id === value) || (!!firstCategory && name.toLowerCase().includes(firstCategory)));
                  const category = cpCategories.find((c) => c.id === key);
                  return [
                    <Row
                      key={key}
                      onClick={() => setToggled({ ...toggled, [key]: !unfolded })}
                      expanded={unfolded}
                      leading={<Tile iconName={category?.icon} color={category?.color} size={30} />}
                      title={name}
                      subtitle={unfolded ? undefined : items.map((cp) => cp.name).join(", ")}
                      trailing={<Meta>{items.length}</Meta>}
                    />,
                    ...(unfolded ? items.map((cp) => row(cp, false, true)) : []),
                  ];
                })}
              </Group>
            </Section>
          ))}
        </>
      )}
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
