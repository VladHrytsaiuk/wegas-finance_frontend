import { useEffect, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { HiCheck, HiChevronDown, HiXMark } from "react-icons/hi2";

import { getInvestOperationsApi } from "../../../services/apiInvest";
import { useDebounce } from "../../../hooks/useDebounce";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { Chip, WrapRow } from "../../../mobile/ui/Chips";
import { Empty, NothingFound } from "../../../mobile/ui/Empty";
import { Group, Row } from "../../../mobile/ui/Group";
import { LargeTitle, Screen } from "../../../mobile/ui/Screen";
import { SearchField } from "../../../mobile/ui/SearchField";
import { Sheet } from "../../../mobile/ui/Sheet";
import { DataState } from "./DataState";
import { InvestAdd } from "./lazySheets";
import { Lazy } from "./layout";
import { OperationMonths } from "./rows";
import { useInstruments, usePortfolio } from "./useInvest";

// Журнал: усе, що відбувалося з інвестиціями. З нього рахуються і портфель, і
// прибуток, і податки, тож саме тут виправляють помилки.

const PAGE = 50;

const TYPES = [
  { value: "", label: "Усі операції" },
  { value: "trades", label: "Купівлі й продажі" },
  { value: "income", label: "Виплати" },
  { value: "moves", label: "Поповнення й перекази" },
  { value: "costs", label: "Комісії й податки" },
];

type Filter = "type" | "account" | "year";

export default function InvestOperations() {
  usePageTitle("Операції");
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState<Filter | null>(null);
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState(params.get("q") ?? "");
  const q = useDebounce(query.trim(), 300);
  const { data: portfolio } = usePortfolio();
  const { data: instruments = [] } = useInstruments();

  const value = (name: string) => params.get(name) ?? "";
  const put = (name: string, next: string) =>
    setParams(
      (was) => {
        const now = new URLSearchParams(was);
        if (next) now.set(name, next);
        else now.delete(name);
        return now;
      },
      { replace: true },
    );
  // Пошук теж в адресі: до списку повертаються з операції тим самим, яким його лишили.
  useEffect(() => {
    if (q !== (params.get("q") ?? "")) put("q", q);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- лише коли людина дописала запит
  }, [q]);
  const filter = {
    type: value("type") || undefined,
    account: value("account") || undefined,
    year: value("year") || undefined,
    instrument: value("instrument") || undefined,
    problems: value("problems") ? ("1" as const) : undefined,
    q: q || undefined,
  };
  const list = useInfiniteQuery({
    queryKey: ["invest", "operations", filter],
    queryFn: ({ pageParam }) => getInvestOperationsApi({ ...filter, limit: PAGE, offset: pageParam }),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => {
      const got = pages.reduce((n, p) => n + p.items.length, 0);
      return got < last.total ? got : undefined;
    },
    placeholderData: (previous) => previous,
  });
  const { data, hasNextPage, isFetchingNextPage, fetchNextPage } = list;

  const items = data?.pages.flatMap((p) => p.items) ?? [];
  const years = data?.pages[0].years ?? [];
  const accounts = portfolio?.accounts ?? [];
  const filtered = Object.values(filter).some(Boolean);
  const asset = instruments.find((x) => x.id === filter.instrument);

  const options: Record<Filter, { title: string; items: { value: string; label: string }[] }> = {
    type: { title: "Що показати", items: TYPES },
    account: { title: "Рахунок", items: [{ value: "", label: "Усі рахунки" }, ...accounts.map((a) => ({ value: a.id, label: a.name }))] },
    year: { title: "Рік", items: [{ value: "", label: "Увесь час" }, ...years.map((y) => ({ value: y, label: y }))] },
  };
  const chip = (name: Filter) => {
    const chosen = value(name);
    const label = options[name].items.find((o) => o.value === chosen)?.label ?? options[name].title;
    return (
      <Chip $active={!!chosen} aria-haspopup="dialog" onClick={() => setOpen(name)}>
        {label} <HiChevronDown size={14} aria-hidden="true" />
      </Chip>
    );
  };

  return (
    <Screen>
      <LargeTitle title="Операції" />
      <SearchField value={query} onChange={setQuery} label="Пошук операцій" placeholder="Актив, рахунок, нотатка" />
      <WrapRow role="group" aria-label="Фільтри" style={{ marginTop: -12 }}>
        {chip("type")}
        {accounts.length > 1 && chip("account")}
        {(years.length > 1 || filter.year) && chip("year")}
        {filter.instrument && (
          <Chip $active aria-label={`Прибрати фільтр: ${asset?.name ?? "актив"}`} onClick={() => put("instrument", "")}>
            {asset?.name ?? "Актив"} <HiXMark size={14} aria-hidden="true" />
          </Chip>
        )}
        {filter.problems && (
          <Chip $active aria-label="Прибрати фільтр: треба перевірити" onClick={() => put("problems", "")}>
            Треба перевірити <HiXMark size={14} aria-hidden="true" />
          </Chip>
        )}
      </WrapRow>
      {!data ? (
        <DataState query={list} />
      ) : items.length === 0 ? (
        filtered ? (
          <NothingFound title="За цими умовами операцій немає">Змініть або приберіть фільтр.</NothingFound>
        ) : (
          <Empty pose="investytsii" title="Операцій ще немає" action={{ label: "Додати операцію", onClick: () => setAdding(true) }}>Тут буде все, що ви купили, продали й отримали. Операцію можна внести вручну або завантажити файлом.</Empty>
        )
      ) : (
        <>
          <OperationMonths items={items} />
          {hasNextPage && (
            <Group>
              <Row onClick={() => fetchNextPage()} disabled={isFetchingNextPage} title={<span style={{ color: "var(--m-accent)" }}>{isFetchingNextPage ? "Завантажуємо…" : "Показати ще"}</span>} />
            </Group>
          )}
        </>
      )}
      <Sheet hideCancel open={!!open} onOpenChange={(next) => !next && setOpen(null)} title={open ? options[open].title : ""}>
        <Group>
          {open &&
            options[open].items.map((o) => (
              <Row
                key={o.value}
                onClick={() => {
                  put(open, o.value);
                  setOpen(null);
                }}
                title={o.label}
                trailing={value(open) === o.value ? <HiCheck size={20} color="var(--m-accent)" aria-label="Обрано" /> : undefined}
              />
            ))}
        </Group>
      </Sheet>
      <Lazy>{adding && <InvestAdd open onOpenChange={setAdding} />}</Lazy>
    </Screen>
  );
}
