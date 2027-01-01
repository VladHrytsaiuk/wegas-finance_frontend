import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { uk, enUS } from "date-fns/locale";
import { HiOutlineAdjustmentsHorizontal, HiOutlineArrowDownTray, HiOutlinePaperClip, HiXMark } from "react-icons/hi2";
import styled from "styled-components";

import { useSettings } from "../context/SettingsContext";
import { useInfiniteTransactionsData } from "../hooks/Transactions/useInfiniteTransactionsData";
import type { TransactionListItem } from "../hooks/Transactions/useTransactionItem";
import { useDebounce } from "../hooks/useDebounce";
import { useIsMobile } from "../hooks/useIsMobile";
import { useMoneyScope } from "../hooks/useMoneyScope";
import { usePageTitle } from "../hooks/usePageTitle";
import { useUserRole } from "../hooks/useUserRole";
import { useAccountLabel } from "../mobile/accountBank";
import { categoryLabel } from "../mobile/categoryLabel";
import { plural } from "../mobile/plural";
import type { DisplayTransaction } from "../mobile/transfers";
import { Chip, WrapRow } from "../mobile/ui/Chips";
import { Empty, NothingFound } from "../mobile/ui/Empty";
import { Amount, Meta, PaneLink } from "../mobile/ui/Group";
import { LargeTitle, Screen } from "../mobile/ui/Screen";
import { ScopeSwitch } from "../mobile/ui/ScopeSwitch";
import { SearchField } from "../mobile/ui/SearchField";
import { Segmented } from "../mobile/ui/Segmented";
import { parseDecimal } from "../mobile/decimal";
import { Skeleton, SkeletonScreen } from "../mobile/ui/Skeleton";
import { ToTop } from "../mobile/ui/ToTop";
import { useTxRow } from "../mobile/ui/useTxRow";
import { getAccountsApi } from "../services/apiAccounts";
import { getCategoriesApi } from "../services/apiCategories";
import { getCounterpartiesApi } from "../services/apiCounterparties";
import { getUsersApi } from "../services/apiUsers";
import type { Account, Category, Counterparty } from "../types";
import { signedMoney, useDayGroups } from "../views/mobile/Operations/useDayGroups";
import { WaitingOperations } from "../views/mobile/Operations/WaitingOperations";
import { CategoryReviewBlock } from "../views/mobile/CategoryReview/CategoryReviewRow";
import { SORTS, type OperationFilters, type OperationSort } from "./operationFilters";
import { OperationsFilterSheet } from "./OperationsFilterSheet";
import { DETAIL_WIDTH, FRAME_GAP, frame, panelSurface } from "./frame";
import { Transaction } from "./lazyScreens";
import { OpenTransactionContext, useOpenTransaction } from "./openTransaction";
import { PaneContext } from "./pane";
import { PeriodPicker } from "./PeriodPicker";
import { QuietButton } from "./QuietButton";
import { usePeriodParam } from "./usePeriodParam";

// Операції на ПК: один рядок керування (тип, період, фільтри, пошук), стрічка по
// днях і вибрана операція поруч. Усі фільтри — в адресі, тож «назад» повертає той самий вигляд.


type Kind = "all" | "expense" | "income" | "transfer";

// Та сама розкладка, що й у рахунках чи боргах: стрічка зліва, операція справа.
// Операція з адресою лягає панеллю рівно на місце правої колонки.
const Frame = styled.div`
  ${frame}
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: ${FRAME_GAP}px;
  height: 100%;

  &[data-split] {
    grid-template-columns: minmax(0, 1fr) ${DETAIL_WIDTH};
  }
`;

const Pane = styled.div`
  ${panelSurface}
  --m-gutter: 24px;
  min-width: 0;
  height: 100%;
  overflow-y: auto;
  overscroll-behavior: contain;

  &[data-pane="page"] {
    container: operations / inline-size;
  }
`;

const LIST_PANE = { kind: "page" } as const;
const DETAIL_PANE = { kind: "detail" } as const;
/** Вужче — деталі не стоять поруч, а відкриваються поверх. */
const SPLIT_FROM = 1200;

const HeadActions = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

const Toolbar = styled.div`
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin: -12px -12px 0;
  padding: 12px;
  background: var(--m-bg);
`;

const Search = styled.div`
  flex: 1 1 200px;
  max-width: 320px;
  margin-left: auto;

  /* Коли переноситься на свій рядок — займає його весь. */
  @container operations (max-width: 940px) {
    max-width: none;
  }
`;

const Days = styled.div`
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  gap: 22px;
`;

const Day = styled.section`
  h2 {
    margin: 0;
    font-size: 15px;
    font-weight: 650;
  }
`;

const DayHead = styled.header`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding-bottom: 4px;
`;

const Rows = styled.div`
  margin: 0 -12px;

  & > a {
    /* Рядок у фокусі не ховається під липкою панеллю фільтрів. */
    scroll-margin-top: 72px;
    padding-left: 12px;
    padding-right: 12px;
  }

  & > a + a::before {
    content: "";
    position: absolute;
    top: 0;
    left: 60px;
    right: 12px;
    height: 1px;
    background: var(--m-separator);
  }
`;

const Cells = styled.span`
  flex: 1;
  min-width: 0;
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr) minmax(0, 1fr) minmax(110px, auto);
  align-items: center;
  gap: 20px;
  font-size: 14px;

  @container (min-width: 760.02px) {
    [data-inline-note] {
      display: none;
    }
  }

  @container (max-width: 760px) {
    grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr) minmax(110px, auto);

    & > [data-note] {
      display: none;
    }
  }

  @container (max-width: 520px) {
    grid-template-columns: minmax(0, 1fr) auto;

    & > [data-account] {
      display: none;
    }
  }
`;

const Clip = styled.span`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--m-label-2);

  svg {
    vertical-align: -3px;
    margin-right: 4px;
  }
`;

const Name = styled(Clip)`
  display: flex;
  flex-direction: column;
  gap: 1px;

  strong,
  small {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  strong {
    font-size: 15px;
    font-weight: 500;
    color: var(--m-label);
  }

  small {
    font-size: 13px;
  }
`;

const Sum = styled.span`
  text-align: right;
  font-variant-numeric: tabular-nums;
`;

const Sentinel = styled.div`
  height: 1px;
`;

interface TableRowProps {
  transaction: DisplayTransaction;
  categories: Category[];
  accounts: Account[];
  /** За сумою днів немає, тож дату показуємо в самому рядку. */
  withDate: boolean;
}

function TableRow({ transaction, categories, accounts, withDate }: TableRowProps) {
  const { language } = useSettings();
  const row = useTxRow({ transaction, categories, accounts });
  const when = withDate
    ? format(new Date(transaction.date), "d MMM yyyy, HH:mm", { locale: language === "uk" ? uk : enUS })
    : row.time;
  const note = row.note === row.title ? "" : row.note;
  const hasPhoto = !!(transaction as { receipt_img?: string }).receipt_img;
  return (
    <PaneLink to={`/transactions/${transaction.id}`} $compact={false}>
      {row.tile}
      <Cells>
        <Name>
          <strong>{row.title}</strong>
          <small>
            {[when, row.kind].filter(Boolean).join(" · ")}
            {/* Колонки нотатки на вужчому списку немає, а саме в ній магазин операцій із банку. */}
            {note && <span data-inline-note=""> · {note}</span>}
          </small>
        </Name>
        <Clip data-account="">{transaction.displaySubtitle ?? row.account}</Clip>
        <Clip data-note="" title={row.note || undefined}>
          {hasPhoto && <HiOutlinePaperClip size={15} aria-label="Є фото чека" />}
          {note}
        </Clip>
        <Sum>
          <Amount $tone={row.tone}>{row.amount}</Amount>
        </Sum>
      </Cells>
    </PaneLink>
  );
}

const list = (value: string | null) => (value ? value.split(",") : []);
const minor = (value: string) => {
  const n = parseDecimal(value);
  return value && Number.isFinite(n) ? Math.round(n * 100) : undefined;
};

export default function DesktopOperations() {
  usePageTitle("Операції");
  const navigate = useNavigate();
  const { currency, language } = useSettings();
  const { user } = useUserRole();
  const [params, setParams] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const { period, setPeriod, setCustom, range } = usePeriodParam("all");

  const kind = (params.get("filter") as Kind) || "all";
  const accountParam = params.get("account");
  const categoryParam = params.get("category");
  const cpParam = params.get("cp");
  const min = params.get("min") ?? "";
  const max = params.get("max") ?? "";
  const sortParam = params.get("sort");
  const filters = useMemo<OperationFilters>(
    () => ({
      accounts: list(accountParam),
      categories: list(categoryParam),
      counterparties: list(cpParam),
      min,
      max,
      sort: (SORTS.find((s) => s.value === sortParam)?.value ?? "date-desc") as OperationSort,
    }),
    [accountParam, categoryParam, cpParam, min, max, sortParam],
  );

  const patch = (values: Record<string, string>) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [key, value] of Object.entries(values)) {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        return next;
      },
      { replace: true },
    );
  const setFilters = (next: OperationFilters) =>
    patch({
      account: next.accounts.join(","),
      category: next.categories.join(","),
      cp: next.counterparties.join(","),
      min: next.min,
      max: next.max,
      sort: next.sort === "date-desc" ? "" : next.sort,
    });

  const [search, setSearch] = useState(() => params.get("q") ?? "");
  const query = useDebounce(search.trim(), 300);
  useEffect(() => {
    // Запис в адресу — це перехід: зайвий закрив би операцію, відкриту за посиланням.
    if ((params.get("q") ?? "") === query) return;
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (query) next.set("q", query);
        else next.delete("q");
        return next;
      },
      { replace: true },
    );
    // Лише коли змінився сам запит: setParams щоразу новий.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const { data: accounts = [] } = useQuery({ queryKey: ["accounts"], queryFn: getAccountsApi });
  const { data: categories = [] } = useQuery({ queryKey: ["categories"], queryFn: getCategoriesApi });
  // Довідник потрібен лише фільтрам і їхнім чипам, а не самому списку.
  const { data: counterparties = [] } = useQuery({
    queryKey: ["counterparties"],
    queryFn: getCounterpartiesApi,
    enabled: filtersOpen || filters.counterparties.length > 0,
  });
  const { data: users = [] } = useQuery({ queryKey: ["users"], queryFn: getUsersApi });

  // Явно вибраний рахунок показуємо, чий би він не був.
  const { owner } = useMoneyScope();
  const result = useInfiniteTransactionsData({
    owner: filters.accounts.length ? undefined : owner,
    type: kind === "all" ? undefined : kind,
    search: query || undefined,
    account_id: filters.accounts.length ? filters.accounts : undefined,
    category_id: filters.categories.length ? filters.categories : undefined,
    counterparty_id: filters.counterparties.length ? filters.counterparties : undefined,
    date_from: period === "all" ? undefined : range.from,
    date_to: period === "all" ? undefined : range.to,
    min_amount: minor(filters.min),
    max_amount: minor(filters.max),
    sort: filters.sort === "date-desc" ? undefined : filters.sort,
    limit: 40,
  });

  const accountLabel = useAccountLabel();
  const byAmount = filters.sort.startsWith("amount");
  const rows = result.transactions as TransactionListItem[];
  const typedAccounts = accounts;
  const groups = useDayGroups(rows, typedAccounts, filters.sort === "date-asc");

  const sentinelRef = useRef<HTMLDivElement>(null);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = result;
  useEffect(() => {
    const node = sentinelRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && hasNextPage && !isFetchingNextPage) fetchNextPage();
      },
      { rootMargin: "600px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  // Кожна умова — чип, який знімається одним кліком.
  const without = (ids: string[], id: string) => ids.filter((v) => v !== id);
  const chips = [
    ...filters.accounts.map((id) => ({
      key: `a${id}`,
      label: accountLabel(accounts.find((a) => a.id === id) ?? { name: "Рахунок" }),
      clear: () => setFilters({ ...filters, accounts: without(filters.accounts, id) }),
    })),
    ...(filters.categories.length > 3
      ? [
          {
            key: "categories",
            label: `${filters.categories.length} ${plural(filters.categories.length, "категорія", "категорії", "категорій")}`,
            clear: () => setFilters({ ...filters, categories: [] }),
          },
        ]
      : filters.categories.map((id) => ({
          key: `c${id}`,
          label: categoryLabel(categories as Category[], id) ?? "Категорія",
          clear: () => setFilters({ ...filters, categories: without(filters.categories, id) }),
        }))),
    ...filters.counterparties.map((id) => ({
      key: `p${id}`,
      label: counterparties.find((c) => c.id === id)?.name ?? "Контрагент",
      clear: () => setFilters({ ...filters, counterparties: without(filters.counterparties, id) }),
    })),
    ...(filters.min || filters.max
      ? [
          {
            key: "amount",
            label: [filters.min && `від ${filters.min}`, filters.max && `до ${filters.max}`].filter(Boolean).join(" "),
            clear: () => setFilters({ ...filters, min: "", max: "" }),
          },
        ]
      : []),
    ...(filters.sort !== "date-desc"
      ? [
          {
            key: "sort",
            label: SORTS.find((s) => s.value === filters.sort)!.label,
            clear: () => setFilters({ ...filters, sort: "date-desc" }),
          },
        ]
      : []),
  ];
  const filtered = chips.length > 0 || kind !== "all" || period !== "all" || !!query;
  const resetAll = () => {
    setSearch("");
    setParams({}, { replace: true });
  };

  // Поки нічого не вибрано, поруч показуємо першу операцію, як і в інших розділах.
  const split = !useIsMobile(SPLIT_FROM);
  const openedId = useOpenTransaction();
  const firstId = (byAmount ? rows[0] : groups[0]?.items[0])?.id;
  const shownId = openedId ?? (split ? (firstId ?? null) : null);

  const screen = (
    <Screen>
      <LargeTitle
        title="Операції"
        subtitle={
          result.isLoading
            ? undefined
            : `${result.totalCount} ${plural(result.totalCount, "операція", "операції", "операцій")}`
        }
        trailing={
          <HeadActions>
            <ScopeSwitch onSwitch={() => filters.accounts.length && setFilters({ ...filters, accounts: [] })} />
          <QuietButton
            onClick={() =>
              navigate("/settings/export", {
                state: {
                  export: {
                    initialFrom: period === "all" ? 0 : range.from,
                    initialTo: period === "all" ? undefined : range.to,
                    initialAccountIds: filters.accounts.length || !owner ? filters.accounts : accounts.filter((a) => a.user_id === owner).map((a) => a.id),
                    initialTab: "transactions",
                  },
                },
              })
            }
          >
            <HiOutlineArrowDownTray size={17} aria-hidden="true" />
            Експорт
          </QuietButton>
          </HeadActions>
        }
      />

      <Toolbar data-toolbar="">
        <Segmented
          label="Тип операцій"
          value={kind}
          onChange={(value) => patch({ filter: value === "all" ? "" : value })}
          options={[
            { value: "all", label: "Усі" },
            { value: "expense", label: "Витрати" },
            { value: "income", label: "Доходи" },
            { value: "transfer", label: "Перекази" },
          ]}
        />
        <PeriodPicker period={period} range={range} onPeriod={setPeriod} onCustom={setCustom} />
        <QuietButton $filled onClick={() => setFiltersOpen(true)}>
          <HiOutlineAdjustmentsHorizontal size={17} aria-hidden="true" />
          Фільтри
        </QuietButton>
        <Search>
          <SearchField value={search} onChange={setSearch} label="Пошук операцій" />
        </Search>
      </Toolbar>

      {chips.length > 0 && (
        <WrapRow>
          {chips.map((chip) => (
            <Chip key={chip.key} $active={false} aria-pressed={undefined} aria-label={`Прибрати: ${chip.label}`} onClick={chip.clear}>
              {chip.label}
              <HiXMark size={15} aria-hidden="true" />
            </Chip>
          ))}
          <QuietButton onClick={resetAll}>Скинути все</QuietButton>
        </WrapRow>
      )}

      <WaitingOperations />
      <CategoryReviewBlock />

      <Days aria-busy={result.isFetching}>
        {byAmount ? (
          <Rows>
            {rows.map((tx) => (
              <TableRow key={tx.id} transaction={tx} categories={categories as Category[]} accounts={typedAccounts} withDate />
            ))}
          </Rows>
        ) : (
          groups.map((group) => (
            <Day key={group.key}>
              <DayHead>
                <h2>{group.label}</h2>
                {group.total !== 0 && <Meta>{signedMoney(group.total, currency, language)}</Meta>}
              </DayHead>
              <Rows>
                {group.items.map((tx) => (
                  <TableRow
                    key={tx.id}
                    transaction={tx}
                    categories={categories as Category[]}
                    accounts={typedAccounts}
                    withDate={false}
                  />
                ))}
              </Rows>
            </Day>
          ))
        )}
        {result.isLoading && <Skeleton />}
        {!result.isLoading && rows.length === 0 && (
          filtered ? (
            <NothingFound>Змініть період або приберіть частину фільтрів.</NothingFound>
          ) : (
            <Empty pose="moneta" title="Операцій поки немає">
              Додайте першу кнопкою «Нова операція» в меню: витрату, дохід, переказ або борг.
            </Empty>
          )
        )}
        <Sentinel ref={sentinelRef} />
      </Days>

      {filtersOpen && (
        <OperationsFilterSheet
          open
          onOpenChange={setFiltersOpen}
          value={filters}
          onChange={setFilters}
          accounts={accounts.filter((a) => !a.closed && (!owner || a.user_id === owner || filters.accounts.includes(a.id)))}
          users={users}
          meId={user?.id}
          categories={categories as Category[]}
          counterparties={counterparties as unknown as Counterparty[]}
        />
      )}
      <ToTop />
    </Screen>
  );

  return (
    <Frame data-frame={split ? undefined : ""} data-split={split ? "" : undefined}>
      <Pane data-pane="page">
        <PaneContext.Provider value={LIST_PANE}>
          <OpenTransactionContext.Provider value={shownId}>{screen}</OpenTransactionContext.Provider>
        </PaneContext.Provider>
      </Pane>
      {split && (
        <Pane data-pane="detail">
          {!openedId && !firstId && result.isLoading && <SkeletonScreen kind="detail" />}
          {!openedId && firstId && (
            <PaneContext.Provider value={DETAIL_PANE}>
              <Suspense fallback={<SkeletonScreen kind="detail" />}>
                <Transaction key={firstId} id={firstId} />
              </Suspense>
            </PaneContext.Provider>
          )}
        </Pane>
      )}
    </Frame>
  );
}
