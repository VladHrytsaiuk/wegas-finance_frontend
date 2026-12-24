import type { CatalogKind, CatalogRecord } from "../../services/apiAdminCatalog";

// Довідник для показу: групи та їхній вміст. Категорії (батьківська й
// підкатегорії) і контрагенти (група й магазини) влаштовані однаково.

export interface CatalogGroup {
  id: string;
  /** null — «Без групи»: контрагенти, які нікуди не віднесені. */
  record: CatalogRecord | null;
  name: string;
  usage: number;
  items: CatalogRecord[];
}

/** Адреса «Без групи» та архіву в параметрі group. */
export const NO_GROUP = "none";
export const ARCHIVE = "archive";

export interface CatalogConfig {
  title: string;
  types: { value: string; label: string }[];
  /** Що лежить у групах і чим самі групи є на сервері. */
  groupKind: CatalogKind;
  itemKind: CatalogKind;
  addGroup: string;
  addItem: string;
  /** Форми слова: 1, 2, 5. */
  items: [string, string, string];
  groups: [string, string, string];
}

export const CATALOGS: Record<"categories" | "counterparties", CatalogConfig> = {
  categories: {
    title: "Категорії",
    types: [
      { value: "expense", label: "Витрати" },
      { value: "income", label: "Доходи" },
    ],
    groupKind: "categories",
    itemKind: "categories",
    addGroup: "Категорія",
    addItem: "Підкатегорія",
    items: ["підкатегорія", "підкатегорії", "підкатегорій"],
    groups: ["категорія", "категорії", "категорій"],
  },
  counterparties: {
    title: "Контрагенти",
    types: [
      { value: "shop", label: "Магазини" },
      { value: "person", label: "Люди" },
      { value: "other", label: "Інше" },
    ],
    groupKind: "counterparty-categories",
    itemKind: "counterparties",
    addGroup: "Група",
    addItem: "Контрагент",
    items: ["контрагент", "контрагенти", "контрагентів"],
    groups: ["група", "групи", "груп"],
  },
};

const isOther = (name: string) => /^інше/i.test(name.trim());

/** Найуживаніше зверху, «Інше» — завжди внизу. */
function byUsage(a: { name: string; usage: number }, b: { name: string; usage: number }) {
  return Number(isOther(a.name)) - Number(isOther(b.name)) || b.usage - a.usage || a.name.localeCompare(b.name, "uk");
}

const usageOf = (record: CatalogRecord) => record.usage_count ?? 0;
const sorted = (records: CatalogRecord[]) =>
  [...records].sort((a, b) => byUsage({ name: a.name, usage: usageOf(a) }, { name: b.name, usage: usageOf(b) }));

export function categoryGroups(all: CatalogRecord[]): CatalogGroup[] {
  const live = all.filter((c) => !c.is_archived);
  return live
    .filter((c) => !c.parent_id)
    .map((record) => {
      const items = sorted(live.filter((c) => c.parent_id === record.id));
      return { id: record.id, record, name: record.name, items, usage: items.reduce((sum, c) => sum + usageOf(c), usageOf(record)) };
    })
    .sort(byUsage);
}

export function counterpartyGroups(allGroups: CatalogRecord[], all: CatalogRecord[], type: string): CatalogGroup[] {
  const live = all.filter((c) => !c.is_archived);
  const groups = allGroups
    .filter((g) => !g.is_archived)
    .map((record) => ({
      id: record.id,
      record,
      name: record.name,
      usage: usageOf(record),
      items: sorted(live.filter((c) => c.category_id === record.id)),
    }))
    .sort(byUsage);
  const known = new Set(groups.map((g) => g.id));
  const loose = sorted(live.filter((c) => c.type === type && (!c.category_id || !known.has(c.category_id))));
  if (loose.length === 0) return groups;
  return [
    ...groups,
    { id: NO_GROUP, record: null, name: "Без групи", usage: loose.reduce((sum, c) => sum + usageOf(c), 0), items: loose },
  ];
}
