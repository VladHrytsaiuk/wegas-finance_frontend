import { useMemo, useState } from "react";
import { HiOutlinePencilSquare, HiPlus } from "react-icons/hi2";
import styled from "styled-components";

import type { Counterparty, CounterpartyCategory } from "../../../types";
import { useCounterpartyData } from "../../../hooks/Counterparties/useCounterpartyData";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { useUserRole } from "../../../hooks/useUserRole";
import { CounterpartyTile } from "../../../mobile/counterpartyTile";
import { ConfirmSheet } from "../../../mobile/ui/ConfirmSheet";
import { Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { ScreenState } from "../../../mobile/ui/Loader";
import { NavButton } from "../../../mobile/ui/NavBar";
import { SearchField } from "../../../mobile/ui/SearchField";
import { Segmented } from "../../../mobile/ui/Segmented";
import { Tile } from "../../../mobile/ui/Tile";
import { CATALOG_SORTS, copyOnWriteMessage, matches, sortByName, type CatalogSort, type CpKind } from "./catalog";
import { CpCategorySheet } from "./CpCategorySheet";
import { CounterpartySheet } from "./CounterpartySheet";
import { SettingsScreen } from "./SettingsScreen";
import { SortBar } from "./SortBar";
import { Empty, NothingFound } from "../../../mobile/ui/Empty";

// Контрагенти: магазини, люди, інші; групи за категоріями; пошук і сортування.

const Indent = styled.span`
  display: flex;
  padding-left: 22px;
`;

type Filter = "all" | CpKind;
const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "Усі" },
  { value: "shop", label: "Магазини" },
  { value: "person", label: "Люди" },
  { value: "other", label: "Інше" },
];
const TYPE_PLURAL: Record<CpKind, string> = { shop: "Магазини", person: "Люди", other: "Інше" };

interface Block {
  key: string;
  category: CounterpartyCategory;
  items: Counterparty[];
}

interface TypeSection {
  type: CpKind;
  blocks: Block[];
  /** Без категорії: показуємо одразу, без згортання. */
  loose: Counterparty[];
}

export default function MobileCounterparties() {
  usePageTitle("Контрагенти");
  const { canManageStructure } = useUserRole();
  const { counterparties, categories, isLoading } = useCounterpartyData();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<CatalogSort>("default");
  const [sortOpen, setSortOpen] = useState(false);
  const [addChoice, setAddChoice] = useState(false);
  const [newCp, setNewCp] = useState(false);
  const [newCat, setNewCat] = useState(false);
  const [editCp, setEditCp] = useState<Counterparty | null>(null);
  const [editCat, setEditCat] = useState<CounterpartyCategory | null>(null);
  const [system, setSystem] = useState<{ cp?: Counterparty; cat?: CounterpartyCategory } | null>(null);

  // Контрагентів сотні: категорії згорнуті, під час пошуку видно все знайдене.
  const [unfolded, setUnfolded] = useState<string[]>([]);
  const toggle = (id: string) => setUnfolded((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  // Щойно збережений запис має бути на очах, а не в згорнутій категорії.
  const reveal = (id: string) => setUnfolded((ids) => (ids.includes(id) ? ids : [...ids, id]));

  const sections = useMemo<TypeSection[]>(() => {
    const list = Array.isArray(counterparties) ? counterparties : [];
    const cats = Array.isArray(categories) ? categories : [];
    const types = filter === "all" ? (["shop", "person", "other"] as CpKind[]) : [filter];
    const q = query.trim();
    const knownIds = new Set(cats.map((c) => c.id));
    return types
      .map((type) => {
        const ofType = list.filter((cp) => cp.type === type);
        const blocks = sortByName(cats.filter((c) => c.type === type), sort).flatMap((category) => {
          const own = matches(category.name, q);
          const items = sortByName(ofType.filter((cp) => cp.category_id === category.id && (own || matches(cp.name, q))), sort);
          return q && !own && items.length === 0 ? [] : [{ key: category.id, category, items }];
        });
        const loose = sortByName(ofType.filter((cp) => (!cp.category_id || !knownIds.has(cp.category_id)) && matches(cp.name, q)), sort);
        return { type, blocks, loose };
      })
      .filter((section) => section.blocks.length > 0 || section.loose.length > 0);
  }, [counterparties, categories, filter, query, sort]);

  const openCp = (cp: Counterparty) => {
    if (!canManageStructure) return;
    if (cp.global_template_id) setSystem({ cp });
    else setEditCp(cp);
  };
  const openCat = (cat: CounterpartyCategory) => {
    if (!canManageStructure) return;
    if (cat.global_template_id) setSystem({ cat });
    else setEditCat(cat);
  };

  const defaultType: CpKind = filter === "all" ? "shop" : filter;
  const categoryOf = (cp: Counterparty) => categories.find((c) => c.id === cp.category_id);

  const row = (cp: Counterparty, nested: boolean) => {
    const tile = <CounterpartyTile cp={cp} category={categoryOf(cp)} size={nested ? 28 : 34} />;
    return (
      <Row
        key={cp.id}
        onClick={canManageStructure ? () => openCp(cp) : undefined}
        leading={nested ? <Indent>{tile}</Indent> : tile}
        title={cp.name}
        chevron={canManageStructure}
      />
    );
  };

  return (
    <SettingsScreen
      title="Контрагенти"
      trailing={
        canManageStructure ? (
          <NavButton type="button" aria-label="Новий контрагент або категорія" onClick={() => setAddChoice(true)}>
            <HiPlus size={24} />
          </NavButton>
        ) : undefined
      }
    >
      <Segmented label="Тип контрагентів" options={FILTERS} value={filter} onChange={setFilter} />
      <SearchField value={query} onChange={setQuery} label="Пошук контрагентів" />

      {isLoading ? (
        <ScreenState loading>Завантаження…</ScreenState>
      ) : sections.length === 0 ? (
        query ? <NothingFound>Спробуйте інше слово.</NothingFound> : <Empty pose="katehorii" title="Контрагентів ще немає">Натисніть «+», щоб додати.</Empty>
      ) : (
        sections.map((section, index) => (
          <Section
            key={section.type}
            caption={TYPE_PLURAL[section.type]}
            action={index === 0 && <SortBar sort={sort} onOpen={() => setSortOpen(true)} />}
          >
            <Group>
              {section.blocks.flatMap(({ key, category, items }) => {
                const isOpen = !!query.trim() || unfolded.includes(key);
                return [
                  <Row
                    key={key}
                    onClick={() => toggle(key)}
                    expanded={isOpen}
                    leading={<Tile iconName={category.icon} color={category.color} size={34} />}
                    title={category.name}
                    trailing={<Meta>{items.length}</Meta>}
                  />,
                  ...(isOpen && canManageStructure
                    ? [
                        <Row
                          key={`${key}-edit`}
                          onClick={() => openCat(category)}
                          leading={
                            <Indent>
                              <Tile icon={<HiOutlinePencilSquare size={16} />} tint="gray" size={28} />
                            </Indent>
                          }
                          title={`Змінити «${category.name}»`}
                        />,
                      ]
                    : []),
                  ...(isOpen ? items : []).map((cp) => row(cp, true)),
                ];
              })}
              {section.loose.map((cp) => row(cp, false))}
            </Group>
          </Section>
        ))
      )}

      <ConfirmSheet
        open={addChoice}
        onOpenChange={setAddChoice}
        message="Додати"
        actions={[
          { label: "Новий контрагент", onSelect: () => setNewCp(true) },
          { label: "Нова категорія", onSelect: () => setNewCat(true) },
        ]}
      />
      <ConfirmSheet
        open={sortOpen}
        onOpenChange={setSortOpen}
        message="Сортувати контрагентів"
        actions={CATALOG_SORTS.map((s) => ({ label: s.value === sort ? `✓ ${s.label}` : s.label, onSelect: () => setSort(s.value) }))}
      />
      <ConfirmSheet
        open={!!system}
        onOpenChange={(o) => !o && setSystem(null)}
        message={copyOnWriteMessage(system?.cp?.name ?? system?.cat?.name ?? "")}
        actions={[
          {
            label: "Продовжити",
            onSelect: () => {
              if (system?.cp) setEditCp(system.cp);
              if (system?.cat) setEditCat(system.cat);
              setSystem(null);
            },
          },
        ]}
      />
      {newCp && (
        <CounterpartySheet open={newCp} onOpenChange={(o) => !o && setNewCp(false)} categories={categories} defaultType={defaultType} onSaved={reveal} />
      )}
      {editCp && (
        <CounterpartySheet
          key={editCp.id}
          open={!!editCp}
          onOpenChange={(o) => !o && setEditCp(null)}
          counterparty={editCp}
          categories={categories}
          defaultType={defaultType}
          onSaved={reveal}
        />
      )}
      {newCat && <CpCategorySheet open={newCat} onOpenChange={(o) => !o && setNewCat(false)} defaultType={defaultType} />}
      {editCat && (
        <CpCategorySheet
          key={editCat.id}
          open={!!editCat}
          onOpenChange={(o) => !o && setEditCat(null)}
          category={editCat}
          defaultType={defaultType}
        />
      )}
    </SettingsScreen>
  );
}
