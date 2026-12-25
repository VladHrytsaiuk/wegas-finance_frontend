import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { HiOutlineEyeSlash, HiOutlineLockClosed, HiPlus } from "react-icons/hi2";
import styled from "styled-components";

import { getShoppingListsApi } from "../../../services/apiShopping";
import { useUsers } from "../../../hooks/Settings/useUsers";
import { useUserRole } from "../../../hooks/useUserRole";
import { Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { ConfirmSheet } from "../../../mobile/ui/ConfirmSheet";
import { ScreenState } from "../../../mobile/ui/Loader";
import { NavBar, NavButton } from "../../../mobile/ui/NavBar";
import { LargeTitle } from "../../../mobile/ui/Screen";
import { SearchField } from "../../../mobile/ui/SearchField";
import { ListTile } from "./ListTile";
import { ShoppingListSheet } from "./ShoppingListSheet";
import {
  boughtCount,
  filterShoppingLists,
  matchingItemName,
  SHOPPING_FILTERS,
  SHOPPING_SORTS,
  type ShoppingFilter,
  type ShoppingSort,
} from "./shopping";
import { useUrlState } from "../../../mobile/useUrlState";
import { plural } from "../../../mobile/plural";
import { Page, Body, SortPick } from "../../../mobile/ui/Page";
import { Empty, NothingFound } from "../../../mobile/ui/Empty";
import { Chip, ChipRow } from "../../../mobile/ui/Chips";

// Покупки: списки як у «Нагадуваннях» — колір, скільки лишилось купити, чий список.

const Sub = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 4px;
`;

const FILTERS = SHOPPING_FILTERS.map((f) => f.value);
const SORTS = SHOPPING_SORTS.map((s) => s.value);

export default function MobileShopping() {
  const navigate = useNavigate();
  const { user } = useUserRole();
  const { users } = useUsers();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useUrlState<ShoppingFilter>("filter", "all", FILTERS);
  const [sort, setSort] = useUrlState<ShoppingSort>("sort", "date-desc", SORTS);
  const [sortOpen, setSortOpen] = useState(false);
  const [creating, setCreating] = useState(false);

  const { data: lists = [], isLoading } = useQuery({
    queryKey: ["shopping-lists"],
    queryFn: getShoppingListsApi,
  });
  const visible = useMemo(
    () => filterShoppingLists(lists, { query, filter, sort }),
    [lists, query, filter, sort],
  );

  // Лише ті фільтри, за якими щось знайдеться; вибраний не зникає.
  const filterOptions = SHOPPING_FILTERS.filter(
    (f) => f.value === "all" || f.value === filter || lists.some((l) => l.visibility === f.value),
  );

  const authorOf = (userId: string) =>
    String(userId) === String(user?.id)
      ? null
      : users.find((u) => String(u.id) === String(userId))?.name || "Інший учасник";

  return (
    <Page>
      <NavBar
        backLabel="Ще"
        onBack={() => navigate("/more")}
        trailing={
          <NavButton
            type="button"
            aria-label="Новий список"
            onClick={() => setCreating(true)}
          >
            <HiPlus size={24} />
          </NavButton>
        }
      />
      <Body>
        <LargeTitle title="Покупки" />

        {lists.length > 0 && (
          <>
            <SearchField
              value={query}
              onChange={setQuery}
              label="Пошук списків і товарів"
            />
            {filterOptions.length > 2 && <ChipRow role="group" aria-label="Хто бачить">
              {filterOptions.map((f) => (
                <Chip
                  key={f.value}
                  type="button"
                  $active={filter === f.value}
                  onClick={() => setFilter(f.value)}
                >
                  {f.label}
                </Chip>
              ))}
            </ChipRow>}
          </>
        )}

        {isLoading && <ScreenState loading>Завантаження…</ScreenState>}

        {visible.length > 0 && (
          <Section
            caption={`${visible.length} ${plural(visible.length, "список", "списки", "списків")}`}
            action={
              <SortPick onClick={() => setSortOpen(true)} label={SHOPPING_SORTS.find((s) => s.value === sort)?.label} />
            }
          >
            <Group>
              {visible.map((list) => {
                const bought = boughtCount(list);
                const left = list.items.length - bought;
                const author = authorOf(list.user_id);
                const hit = matchingItemName(list, query);
                return (
                  <Row
                    key={list.id}
                    to={`/shopping/${list.id}`}
                    leading={<ListTile color={list.color} />}
                    title={list.title}
                    subtitle={
                      <Sub>
                        {list.visibility === "private" && (
                          <HiOutlineLockClosed size={12} aria-label="Тільки я" />
                        )}
                        {list.visibility === "hidden" && (
                          <HiOutlineEyeSlash size={12} aria-label="Приховано" />
                        )}
                        {hit
                          ? `Є «${hit}»`
                          : list.items.length === 0
                            ? "Порожній список"
                            : left === 0
                              ? "Усе куплено"
                              : `Куплено ${bought} з ${list.items.length}`}
                      </Sub>
                    }
                    trailing={author ? <Meta>{author}</Meta> : undefined}
                    chevron
                  />
                );
              })}
            </Group>
          </Section>
        )}

        {!isLoading && lists.length === 0 && (
          <Empty pose="pokupky" title="Кошик порожній" action={{ label: "Створити список", onClick: () => setCreating(true) }}>
            Створіть список, і вся сімʼя бачитиме, що купити.
          </Empty>
        )}
        {!isLoading && lists.length > 0 && visible.length === 0 && (
          <NothingFound />
        )}
      </Body>

      <ConfirmSheet
        open={sortOpen}
        onOpenChange={setSortOpen}
        message="Сортувати списки"
        actions={SHOPPING_SORTS.map((s) => ({
          label: s.value === sort ? `✓ ${s.label}` : s.label,
          onSelect: () => setSort(s.value),
        }))}
      />
      {creating && (
        <ShoppingListSheet
          open={creating}
          onOpenChange={(open) => !open && setCreating(false)}
        />
      )}
    </Page>
  );
}
