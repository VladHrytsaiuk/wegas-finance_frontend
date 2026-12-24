import { useMemo, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { HiOutlineArchiveBox, HiPlus } from "react-icons/hi2";

import { QuietButton } from "../../desktop/QuietButton";
import { useCatalog, useRestoreCatalog } from "../../hooks/Admin/useAdminCatalog";
import { useIsMobile } from "../../hooks/useIsMobile";
import { usePageTitle } from "../../hooks/usePageTitle";
import { plural } from "../../mobile/plural";
import { Empty } from "../../mobile/ui/Empty";
import { Group, Meta, Row, Section } from "../../mobile/ui/Group";
import { DetailHero } from "../../mobile/ui/Page";
import { LargeTitle } from "../../mobile/ui/Screen";
import { SearchField } from "../../mobile/ui/SearchField";
import { Segmented } from "../../mobile/ui/Segmented";
import { Tile } from "../../mobile/ui/Tile";
import type { CatalogKind, CatalogRecord } from "../../services/apiAdminCatalog";
import { matches } from "../../views/mobile/Settings/catalog";
import { AdminScreen, HeadActions, ListAndDetail, Loading, LoadProblem, Panel } from "./AdminScreen";
import { ARCHIVE, CATALOGS, categoryGroups, counterpartyGroups, type CatalogGroup } from "./catalog";
import { CatalogSheet, type CatalogDraft } from "./CatalogSheet";

// Загальний довідник, з якого кожна сім'я отримує свої категорії й контрагентів.
// Ліворуч групи, праворуч вміст вибраної; на телефоні — по одному екрану.

const operations = (n: number) => `${n.toLocaleString("uk-UA")} ${plural(n, "операція", "операції", "операцій")}`;
const NO_RECORDS: CatalogRecord[] = [];

export default function AdminCatalog() {
  const { pathname } = useLocation();
  const which = pathname.endsWith("/counterparties") ? "counterparties" : "categories";
  // Різні довідники — різні екрани: пошук і відкрите вікно не переходять з одного в інший.
  return <Catalog key={which} which={which} />;
}

function Catalog({ which }: { which: keyof typeof CATALOGS }) {
  const config = CATALOGS[which];
  usePageTitle(config.title);
  const isMobile = useIsMobile();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const [draft, setDraft] = useState<CatalogDraft | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  // Щоразу чиста форма, навіть для того самого запису.
  const [opening, setOpening] = useState(0);
  const restore = useRestoreCatalog();

  const separate = config.groupKind !== config.itemKind;
  const itemsQuery = useCatalog(config.itemKind);
  const groupsQuery = useCatalog(config.groupKind, separate);
  const items = itemsQuery.data ?? NO_RECORDS;
  const groupRecords = separate ? (groupsQuery.data ?? NO_RECORDS) : items;
  const loading = itemsQuery.isLoading || (separate && groupsQuery.isLoading);

  const type = config.types.some((t) => t.value === params.get("type")) ? params.get("type")! : config.types[0].value;
  const groups = useMemo(() => {
    const ofType = groupRecords.filter((g) => g.type === type);
    return separate ? counterpartyGroups(ofType, items, type) : categoryGroups(ofType);
  }, [groupRecords, items, separate, type]);

  const archived = useMemo(
    () => [
      ...(separate ? groupRecords.filter((g) => g.is_archived).map((record) => ({ record, kind: config.groupKind })) : []),
      ...items.filter((i) => i.is_archived).map((record) => ({ record, kind: config.itemKind })),
    ],
    [config, groupRecords, items, separate],
  );

  if ((itemsQuery.isError && !itemsQuery.data) || (separate && groupsQuery.isError && !groupsQuery.data)) {
    return (
      <LoadProblem
        onRetry={() => {
          itemsQuery.refetch();
          if (separate) groupsQuery.refetch();
        }}
      />
    );
  }

  const go = (next: { type?: string; group?: string | null }) =>
    setParams(
      (prev) => {
        const copy = new URLSearchParams(prev);
        if (next.type) {
          if (next.type === config.types[0].value) copy.delete("type");
          else copy.set("type", next.type);
        }
        if (next.group) copy.set("group", next.group);
        else copy.delete("group");
        return copy;
      },
      { replace: true },
    );

  const openSheet = (next: CatalogDraft) => {
    setDraft(next);
    setOpening((n) => n + 1);
    setSheetOpen(true);
  };
  const edit = (kind: CatalogKind, record: CatalogRecord) => openSheet({ kind, record, type: record.type });

  const wanted = params.get("group");
  const inArchive = wanted === ARCHIVE;
  const selected = inArchive ? undefined : (groups.find((g) => g.id === wanted) ?? (isMobile ? undefined : groups[0]));
  const add = (group?: CatalogGroup) =>
    openSheet({ kind: group ? config.itemKind : config.groupKind, type, parentId: group?.record?.id });

  const itemRow = (item: CatalogRecord, group?: CatalogRecord | null, subtitle?: string) => (
    <Row
      key={item.id}
      onClick={() => edit(config.itemKind, item)}
      leading={<Tile logo={item.logo} iconName={item.icon || group?.icon} color={item.color || group?.color} />}
      title={item.name}
      subtitle={subtitle}
      trailing={!!item.usage_count && <Meta>{operations(item.usage_count)}</Meta>}
    />
  );

  const found = query.trim()
    ? groups.flatMap((g) => g.items.filter((i) => matches(i.name, query)).map((item) => ({ item, group: g })))
    : [];
  const shown = query.trim() ? groups.filter((g) => matches(g.name, query)) : groups;

  const list = (
    <>
      <LargeTitle
        title={config.title}
        trailing={
          <QuietButton onClick={() => add()}>
            <HiPlus size={17} aria-hidden="true" />
            {config.addGroup}
          </QuietButton>
        }
      />
      <Segmented label="Тип" options={config.types} value={type} onChange={(next) => go({ type: next })} />
      <SearchField value={query} onChange={setQuery} label="Пошук у довіднику" />
      {loading ? (
        <Loading />
      ) : (
        <>
          {shown.length > 0 && (
            <Group>
              {shown.map((g) => (
                <Row
                  key={g.id}
                  onClick={() => go({ group: g.id })}
                  current={!isMobile && g.id === selected?.id}
                  leading={<Tile iconName={g.record?.icon} color={g.record?.color} />}
                  title={g.name}
                  subtitle={g.items.length > 0 ? `${g.items.length} ${plural(g.items.length, ...config.items)}` : "Порожня"}
                  trailing={g.usage > 0 && <Meta>{operations(g.usage)}</Meta>}
                  chevron={isMobile}
                />
              ))}
            </Group>
          )}
          {found.length > 0 && (
            <Section title="Усередині груп">
              <Group>{found.map(({ item, group }) => itemRow(item, group.record, group.name))}</Group>
            </Section>
          )}
          {shown.length === 0 && found.length === 0 && (
            <Empty>{query.trim() ? "Нічого не знайдено." : "Тут ще порожньо."}</Empty>
          )}
          {!query.trim() && (
            <Group>
              <Row
                onClick={() => go({ group: ARCHIVE })}
                current={!isMobile && inArchive}
                leading={<Tile icon={<HiOutlineArchiveBox size={18} />} />}
                title="Архів"
                trailing={<Meta>{archived.length}</Meta>}
                chevron={isMobile}
              />
            </Group>
          )}
        </>
      )}
    </>
  );

  const archive = (
    <>
      <LargeTitle title="Архів" subtitle="Нові сімʼї цього не отримують" />
      {archived.length === 0 ? (
        <Empty>Архів порожній.</Empty>
      ) : (
        <Group>
          {archived.map(({ record, kind }) => (
            <Row
              key={record.id}
              leading={<Tile logo={record.logo} iconName={record.icon} color={record.color} />}
              title={record.name}
              subtitle={archiveNote(record, kind, items)}
              trailing={
                <QuietButton
                  disabled={restore.isPending}
                  aria-label={`Повернути «${record.name}»`}
                  onClick={() => restore.mutate({ kind, id: record.id })}
                >
                  Повернути
                </QuietButton>
              }
            />
          ))}
        </Group>
      )}
    </>
  );

  const record = selected?.record;
  const group = selected && (
    <>
      <DetailHero
        tile={<Tile iconName={record?.icon} color={record?.color} size={44} />}
        title={selected.name}
        meta={`${selected.items.length} ${plural(selected.items.length, ...config.items)}, ${selected.usage > 0 ? operations(selected.usage) : "операцій ще немає"}`}
      />
      <HeadActions style={{ justifyContent: "flex-start", marginLeft: -12 }}>
        <QuietButton onClick={() => add(selected)}>
          <HiPlus size={17} aria-hidden="true" />
          {config.addItem}
        </QuietButton>
        {record && <QuietButton onClick={() => edit(config.groupKind, record)}>Змінити</QuietButton>}
      </HeadActions>
      {selected.items.length === 0 ? (
        <Empty>Усередині ще нічого немає.</Empty>
      ) : (
        <Group>{selected.items.map((item) => itemRow(item, record))}</Group>
      )}
    </>
  );

  const detail = inArchive ? archive : group;
  const inside = draft?.record
    ? items.filter((i) => !i.is_archived && (separate ? i.category_id : i.parent_id) === draft.record?.id).length
    : 0;

  const sheet = draft && (
    <CatalogSheet
      key={opening}
      open={sheetOpen}
      onOpenChange={setSheetOpen}
      draft={draft}
      config={config}
      groups={separate ? groupRecords : items.filter((i) => !i.parent_id)}
      inside={inside}
      onSaved={(saved) => {
        // Збережене лишається перед очима, навіть якщо змінили тип чи групу.
        const home = (separate ? saved.category_id : saved.parent_id) || (draft.kind === config.groupKind ? saved.id : null);
        go({ type: saved.type, group: home });
      }}
    />
  );

  if (isMobile) {
    return (
      <AdminScreen back={detail ? { label: config.title, onBack: () => go({ group: null }) } : undefined}>
        {detail ?? list}
        {sheet}
      </AdminScreen>
    );
  }

  return (
    <AdminScreen>
      <ListAndDetail>
        <Panel>{list}</Panel>
        {!loading && detail && <Panel key={wanted ?? selected?.id}>{detail}</Panel>}
      </ListAndDetail>
      {sheet}
    </AdminScreen>
  );
}

function archiveNote(record: CatalogRecord, kind: CatalogKind, all: CatalogRecord[]) {
  if (kind === "counterparty-categories") return "Група";
  if (kind === "counterparties") return "Контрагент";
  const parent = all.find((c) => c.id === record.parent_id);
  return parent ? `Підкатегорія в «${parent.name}»` : "Категорія";
}
