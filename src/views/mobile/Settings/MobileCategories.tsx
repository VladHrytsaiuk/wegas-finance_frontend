import { useMemo, useState } from "react";
import { HiOutlinePencilSquare, HiPlus } from "react-icons/hi2";
import styled from "styled-components";

import type { Category } from "../../../types";
import { useCategoryData } from "../../../hooks/Categories/useCategoryData";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { useUserRole } from "../../../hooks/useUserRole";
import { ConfirmSheet } from "../../../mobile/ui/ConfirmSheet";
import { Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { ScreenState } from "../../../mobile/ui/Loader";
import { NavButton } from "../../../mobile/ui/NavBar";
import { SearchField } from "../../../mobile/ui/SearchField";
import { Segmented } from "../../../mobile/ui/Segmented";
import { Tile } from "../../../mobile/ui/Tile";
import { CategorySheet } from "./CategorySheet";
import { CATALOG_SORTS, copyOnWriteMessage, matches, sortByName, type CatalogSort } from "./catalog";
import { SettingsScreen } from "./SettingsScreen";
import { plural } from "../../../mobile/plural";
import { SortBar } from "./SortBar";
import { Empty, NothingFound } from "../../../mobile/ui/Empty";

// Категорії: витрати й доходи, верхній рівень і підкатегорії; пошук і сортування.

const Indent = styled.span`
  display: flex;
  padding-left: 22px;
`;

const KINDS = [
  { value: "expense" as const, label: "Витрати" },
  { value: "income" as const, label: "Доходи" },
];

export default function MobileCategories() {
  usePageTitle("Категорії");
  const { canManageStructure } = useUserRole();
  const { categories, isLoading } = useCategoryData();
  const [kind, setKind] = useState<"expense" | "income">("expense");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<CatalogSort>("default");
  const [sortOpen, setSortOpen] = useState(false);
  // Підкатегорій десятки: показуємо ті, що розгорнули, а під час пошуку всі знайдені.
  const [unfolded, setUnfolded] = useState<string[]>([]);
  const toggle = (id: string) => setUnfolded((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  // Щойно збережений запис має бути на очах, а не в згорнутій категорії.
  const reveal = (id: string) => setUnfolded((ids) => (ids.includes(id) ? ids : [...ids, id]));
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [systemItem, setSystemItem] = useState<Category | null>(null);

  const roots = useMemo(() => {
    const ofType = categories.filter((c) => c.type === kind);
    const byParent = new Map<string, Category[]>();
    ofType.forEach((c) => {
      if (c.parent_id) byParent.set(c.parent_id, [...(byParent.get(c.parent_id) ?? []), c]);
    });
    const ids = new Set(ofType.map((c) => c.id));
    // Без батька, або батько видалений — показуємо серед верхніх.
    const top = ofType.filter((c) => !c.parent_id || !ids.has(c.parent_id));
    return sortByName(top, sort)
      .map((root) => ({
        root,
        children: sortByName(byParent.get(root.id) ?? [], sort),
      }))
      // Пошук: збіг у назві, у підкатегорії або в батьківській.
      .map(({ root, children }) => {
        if (!query.trim()) return { root, children };
        const own = matches(root.name, query);
        return { root, children: own ? children : children.filter((c) => matches(c.name, query)), show: own || children.some((c) => matches(c.name, query)) };
      })
      .filter((x) => !query.trim() || ("show" in x ? x.show : true));
  }, [categories, kind, query, sort]);

  const open = (category: Category) => {
    if (!canManageStructure) return;
    if (category.global_template_id) setSystemItem(category);
    else setEditing(category);
  };

  return (
    <SettingsScreen
      title="Категорії"
      trailing={
        canManageStructure ? (
          <NavButton type="button" aria-label="Нова категорія" onClick={() => setCreating(true)}>
            <HiPlus size={24} />
          </NavButton>
        ) : undefined
      }
    >
      <Segmented label="Тип категорій" options={KINDS} value={kind} onChange={setKind} />
      {categories.length > 6 && <SearchField value={query} onChange={setQuery} label="Пошук категорій" />}

      {isLoading ? (
        <ScreenState loading>Завантаження…</ScreenState>
      ) : roots.length === 0 ? (
        query ? <NothingFound>Спробуйте інше слово.</NothingFound> : <Empty pose="katehorii" title={`Ще немає категорій ${kind === "expense" ? "витрат" : "доходів"}`} />
      ) : (
        <Section
          caption={`${roots.length} ${plural(roots.length, "категорія", "категорії", "категорій")}`}
          action={roots.length > 1 && <SortBar sort={sort} onOpen={() => setSortOpen(true)} />}
        >
          <Group>
            {roots.flatMap(({ root, children }) => {
              const folds = children.length > 0;
              const isOpen = folds && (!!query.trim() || unfolded.includes(root.id));
              return [
              <Row
                key={root.id}
                onClick={folds ? () => toggle(root.id) : canManageStructure ? () => open(root) : undefined}
                expanded={folds ? isOpen : undefined}
                leading={<Tile iconName={root.icon} color={root.color} size={34} />}
                title={root.name}
                trailing={children.length > 0 ? <Meta>{children.length}</Meta> : undefined}
                chevron={canManageStructure}
              />,
              ...(isOpen && canManageStructure
                ? [
                    <Row
                      key={`${root.id}-edit`}
                      onClick={() => open(root)}
                      leading={
                        <Indent>
                          <Tile icon={<HiOutlinePencilSquare size={16} />} tint="gray" size={28} />
                        </Indent>
                      }
                      title={`Змінити «${root.name}»`}
                    />,
                  ]
                : []),
              ...(isOpen ? children : []).map((child) => (
                <Row
                  key={child.id}
                  onClick={canManageStructure ? () => open(child) : undefined}
                  leading={
                    <Indent>
                      <Tile iconName={child.icon} color={child.color} size={28} />
                    </Indent>
                  }
                  title={child.name}
                  chevron={canManageStructure}
                />
              )),
              ];
            })}
          </Group>
        </Section>
      )}

      <ConfirmSheet
        open={sortOpen}
        onOpenChange={setSortOpen}
        message="Сортувати категорії"
        actions={CATALOG_SORTS.map((s) => ({ label: s.value === sort ? `✓ ${s.label}` : s.label, onSelect: () => setSort(s.value) }))}
      />
      <ConfirmSheet
        open={!!systemItem}
        onOpenChange={(o) => !o && setSystemItem(null)}
        message={copyOnWriteMessage(systemItem?.name ?? "")}
        actions={[
          {
            label: "Продовжити",
            onSelect: () => {
              setEditing(systemItem);
              setSystemItem(null);
            },
          },
        ]}
      />
      {creating && (
        <CategorySheet open={creating} onOpenChange={(o) => !o && setCreating(false)} categories={categories} defaultType={kind} onSaved={reveal} />
      )}
      {editing && (
        <CategorySheet
          key={editing.id}
          open={!!editing}
          onOpenChange={(o) => !o && setEditing(null)}
          category={editing}
          categories={categories}
          defaultType={kind}
          onSaved={reveal}
        />
      )}
    </SettingsScreen>
  );
}
