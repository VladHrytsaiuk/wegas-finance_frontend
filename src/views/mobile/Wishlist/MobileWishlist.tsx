import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  HiOutlineEyeSlash,
  HiOutlineLockClosed,
  HiOutlineUser,
  HiOutlineUsers,
  HiPlus,
} from "react-icons/hi2";
import styled from "styled-components";

import { getWishlistGroupsApi, getWishlistItemsApi } from "../../../services/apiWishlist";
import { useUserRole } from "../../../hooks/useUserRole";
import { Chip, ChipRow } from "../../../mobile/ui/Chips";
import { ConfirmSheet } from "../../../mobile/ui/ConfirmSheet";
import { Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { ScreenState } from "../../../mobile/ui/Loader";
import { NavBar, NavButton } from "../../../mobile/ui/NavBar";
import { LargeTitle } from "../../../mobile/ui/Screen";
import { SearchField } from "../../../mobile/ui/SearchField";
import { Tile } from "../../../mobile/ui/Tile";
import { WishFormSheet } from "./WishFormSheet";
import { WishGroupSheet } from "./WishGroupSheet";
import {
  GROUP_SORTS,
  parseIds,
  processGroups,
  virtualGroups,
  VIRTUAL_MY,
  VIRTUAL_SHARED,
  type GroupFilters,
  type GroupSort,
} from "./wishlist";
import { useUrlState } from "../../../mobile/useUrlState";
import { plural } from "../../../mobile/plural";
import { Page, Body, SortPick } from "../../../mobile/ui/Page";
import { Empty, NothingFound } from "../../../mobile/ui/Empty";

// Вішліст: групи (папки) бажань, віртуальні «Мої» і «Спільні» для бажань без групи.

const Sub = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 4px;
`;

const FILTER_CHIPS: { key: keyof GroupFilters; value: string; label: string }[] = [
  { key: "author", value: "me", label: "Мої" },
  { key: "author", value: "others", label: "Спільні" },
  { key: "visibility", value: "public", label: "Публічні" },
  { key: "visibility", value: "private", label: "Приватні" },
];

const countLabel = (n: number) => `${n} ${plural(n, "бажання", "бажання", "бажань")}`;
const SORTS = GROUP_SORTS.map((s) => s.value);

export default function MobileWishlist() {
  const navigate = useNavigate();
  const { user } = useUserRole();
  const me = user?.id ?? "";
  const [query, setQuery] = useState("");
  const [active, setActive] = useUrlState<string>("filter", "");
  const filters = useMemo<GroupFilters>(() => {
    const picked = active.split(",");
    const of = (key: keyof GroupFilters) =>
      FILTER_CHIPS.filter((c) => c.key === key && picked.includes(c.value)).map((c) => c.value);
    return { author: of("author"), visibility: of("visibility") };
  }, [active]);
  const [sort, setSort] = useUrlState<GroupSort>("sort", "name-asc", SORTS);
  const [sortOpen, setSortOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [creating, setCreating] = useState<"group" | "wish" | null>(null);

  const { data: groups = [], isLoading: loadingGroups } = useQuery({
    queryKey: ["wishlist-groups"],
    queryFn: getWishlistGroupsApi,
  });
  const { data: items = [], isLoading: loadingItems } = useQuery({
    queryKey: ["wishlist-items", undefined],
    queryFn: () => getWishlistItemsApi(undefined),
  });
  const isLoading = loadingGroups || loadingItems;

  const entries = useMemo(
    () => (me ? processGroups(groups, items, { query, filters, sort }, me) : []),
    [groups, items, query, filters, sort, me],
  );
  const virtual = useMemo(
    () => virtualGroups(items, me, query, filters),
    [items, me, query, filters],
  );
  const toggle = (value: string) => {
    const picked = active ? active.split(",") : [];
    setActive(
      (picked.includes(value) ? picked.filter((v) => v !== value) : [...picked, value]).join(","),
    );
  };
  const anyFilter = !!query.trim() || filters.author.length > 0 || filters.visibility.length > 0;
  const shown = entries.length + (virtual.mine ? 1 : 0) + (virtual.shared ? 1 : 0);

  // Вибирати є з чого, лише коли є обидва варіанти; вибраний фільтр не зникає.
  const chips = FILTER_CHIPS.filter((c) => {
    if (filters[c.key].length > 0) return true;
    return c.key === "author"
      ? new Set([...groups, ...items.filter((i) => !i.group_id)].map((x) => x.user_id === me)).size > 1
      : new Set(groups.map((g) => g.visibility === "private")).size > 1;
  });

  return (
    <Page>
      <NavBar
        backLabel="Ще"
        onBack={() => navigate("/more")}
        trailing={
          <NavButton type="button" aria-label="Додати до вішлісту" onClick={() => setAddOpen(true)}>
            <HiPlus size={24} />
          </NavButton>
        }
      />
      <Body>
        <LargeTitle title="Вішліст" />

        {(groups.length > 0 || items.length > 0) && (
          <>
            <SearchField value={query} onChange={setQuery} label="Пошук груп і бажань" />
            {chips.length > 0 && <ChipRow role="group" aria-label="Фільтри груп">
              <Chip $active={!active} onClick={() => setActive("")}>
                Усі
              </Chip>
              {chips.map((c) => (
                <Chip
                  key={`${c.key}-${c.value}`}
                  type="button"
                  $active={filters[c.key].includes(c.value)}
                  onClick={() => toggle(c.value)}
                >
                  {c.label}
                </Chip>
              ))}
            </ChipRow>}
          </>
        )}

        {isLoading && <ScreenState loading>Завантаження…</ScreenState>}

        {shown > 0 && (
          <Section
            caption={`${shown} ${plural(shown, "група", "групи", "груп")}`}
            action={
              <SortPick onClick={() => setSortOpen(true)} label={GROUP_SORTS.find((s) => s.value === sort)?.label} />
            }
          >
            <Group>
              {virtual.mine > 0 && (
                <Row
                  to={`/wishlist/${VIRTUAL_MY}`}
                  leading={<Tile icon={<HiOutlineUser size={22} />} tint="gray" size={40} />}
                  title="Мої бажання"
                  subtitle={countLabel(virtual.mine)}
                  chevron
                />
              )}
              {virtual.shared > 0 && (
                <Row
                  to={`/wishlist/${VIRTUAL_SHARED}`}
                  leading={<Tile icon={<HiOutlineUsers size={22} />} tint="gray" size={40} />}
                  title="Спільні бажання"
                  subtitle={countLabel(virtual.shared)}
                  chevron
                />
              )}
              {entries.map(({ group, count, hit }) => (
                <Row
                  key={group.id}
                  to={`/wishlist/${group.id}`}
                  leading={<Tile iconName={group.icon} color={group.color} size={40} />}
                  title={group.name}
                  subtitle={
                    <Sub>
                      {group.visibility === "private" && (
                        <HiOutlineLockClosed size={12} aria-label="Тільки я" />
                      )}
                      {group.visibility !== "private" && parseIds(group.hidden_from).length > 0 && (
                        <HiOutlineEyeSlash size={12} aria-label="Приховано від когось" />
                      )}
                      {hit ? `Є «${hit}»` : countLabel(count)}
                    </Sub>
                  }
                  trailing={group.user_id !== me ? <Meta>Спільна</Meta> : undefined}
                  chevron
                />
              ))}
            </Group>
          </Section>
        )}

        {!isLoading && groups.length === 0 && items.length === 0 && (
          <Empty pose="vishlist" title="Про що мрієте?" action={{ label: "Додати", onClick: () => setAddOpen(true) }}>
            Створіть першу групу або додайте бажання, щоб почати.
          </Empty>
        )}
        {!isLoading && (groups.length > 0 || items.length > 0) && anyFilter && shown === 0 && (
          <NothingFound />
        )}
      </Body>

      <ConfirmSheet
        open={addOpen}
        onOpenChange={setAddOpen}
        message="Що додати?"
        actions={[
          { label: "Нове бажання", onSelect: () => setCreating("wish") },
          { label: "Нова група", onSelect: () => setCreating("group") },
        ]}
      />
      <ConfirmSheet
        open={sortOpen}
        onOpenChange={setSortOpen}
        message="Сортувати групи"
        actions={GROUP_SORTS.map((s) => ({
          label: s.value === sort ? `✓ ${s.label}` : s.label,
          onSelect: () => setSort(s.value),
        }))}
      />
      {creating === "group" && (
        <WishGroupSheet open onOpenChange={(open) => !open && setCreating(null)} />
      )}
      {creating === "wish" && (
        <WishFormSheet open onOpenChange={(open) => !open && setCreating(null)} groups={groups} />
      )}
    </Page>
  );
}
