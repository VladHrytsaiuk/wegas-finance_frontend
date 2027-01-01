import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router-dom";
import { HiOutlineViewfinderCircle, HiPlus } from "react-icons/hi2";

import { useSettings } from "../../../context/SettingsContext";
import { useBooks } from "../../../hooks/useBooks";
import { useExchangeRates } from "../../../hooks/useExchangeRates";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { useUserRole } from "../../../hooks/useUserRole";
import { Chip, ChipRow } from "../../../mobile/ui/Chips";
import { ConfirmSheet } from "../../../mobile/ui/ConfirmSheet";
import { Empty, NothingFound } from "../../../mobile/ui/Empty";
import { Amount, Group, Row, Section } from "../../../mobile/ui/Group";
import { ScreenState } from "../../../mobile/ui/Loader";
import { NavBar, NavButton } from "../../../mobile/ui/NavBar";
import { Body, Page, SortPick } from "../../../mobile/ui/Page";
import { LargeTitle } from "../../../mobile/ui/Screen";
import { SearchField } from "../../../mobile/ui/SearchField";
import { Sheet } from "../../../mobile/ui/Sheet";
import { useUrlState } from "../../../mobile/useUrlState";
import type { Book, BookInput } from "../../../services/apiBooks";
import { getUsersApi } from "../../../services/apiUsers";
import { formatMoney } from "../../../utils/helpers";
import { BOOK_SORTS, bookDay, bookFilters, booksCount, findBooks, fitsFilter, groupBooks, readingOf, STATUSES, toIsbn, yearOf, type BookSort } from "./books";
import { BookSheet } from "./BookSheet";
import { Cover } from "./Cover";
import { GoalSection } from "./GoalSection";
import { Scanner } from "./Scanner";

// Домашня бібліотека. Пошук і сканер працюють і без інтернету: у книгарні видно, чи
// така книжка вже є вдома.

const SORTS = BOOK_SORTS.map((s) => s.value);

export default function MobileBooks() {
  usePageTitle("Книги");
  const navigate = useNavigate();
  const { currency, language } = useSettings();
  const { convert } = useExchangeRates();
  const { user } = useUserRole();
  const { data, isLoading, isError, refetch } = useBooks();
  const { data: users = [] } = useQuery({ queryKey: ["users"], queryFn: getUsersApi });
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useUrlState<BookSort>("sort", "new", SORTS);
  const [picked, setFilter] = useUrlState<string>("show", "");
  const [sortOpen, setSortOpen] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [reading, setReading] = useState(false);
  const [missing, setMissing] = useState("");
  // «Книга» у формі нового активу веде сюди.
  const [draft, setDraft] = useState<Partial<BookInput> | null>(() => (params.get("new") ? {} : null));
  const [year] = useState(() => new Date().getFullYear());

  const books = data ?? [];
  const filters = bookFilters(books, user?.id);
  const filter = filters.some((f) => f.value === picked) ? picked : "";
  const found = findBooks(books.filter((b) => fitsFilter(b, filter, user?.id)), query);
  const stats = yearOf(books, year, (b) => convert(b.price, b.currency, currency) ?? 0);
  const plain = !query && !filter;
  const wanted = toIsbn(query);

  const closeForm = () => {
    setDraft(null);
    if (params.get("new")) setParams((p) => (p.delete("new"), p), { replace: true });
  };
  const scanned = (isbn: string) => {
    setScanning(false);
    const [own] = findBooks(books, isbn);
    if (own) navigate(`/assets/books/${own.id}`);
    else setMissing(isbn);
  };

  const row = (book: Book) => {
    const mine = readingOf(book, user?.id);
    const about = [
      book.author,
      book.loan ? `${book.loan.person}${book.loan.due_at ? ` до ${bookDay(book.loan.due_at)}` : ""}` : "",
      !book.loan && mine ? (mine.status === "want" ? "Хочу прочитати" : STATUSES.find((s) => s.value === mine.status)?.label) : "",
      sort !== "shelf" ? book.shelf : "",
    ].filter(Boolean);
    return <Row key={book.id} to={`/assets/books/${book.id}`} leading={<Cover book={book} />} title={book.title} subtitle={about.join(", ") || users.find((u) => u.id === book.owner_id)?.name} wrapSubtitle chevron />;
  };

  const scanRow = (
    <Group>
      <Row onClick={() => setScanning(true)} leading={<HiOutlineViewfinderCircle size={24} color="var(--m-accent)" aria-hidden="true" />} title="Чи є така книжка в нас?" subtitle="Сканувати штрихкод" chevron />
    </Group>
  );

  return (
    <Page>
      <NavBar
        backLabel="Активи"
        onBack={() => navigate("/assets")}
        trailing={
          data && (
            <NavButton type="button" aria-label="Нова книжка" onClick={() => setDraft({})}>
              <HiPlus size={24} aria-hidden="true" />
            </NavButton>
          )
        }
      />
      <Body>
        <LargeTitle title="Книги" />
        {isLoading ? (
          <ScreenState loading />
        ) : isError && !data ? (
          <Empty pose="pomylka" title="Не вдалося завантажити книжки" action={{ label: "Повторити", onClick: () => void refetch() }}>
            Перевірте звʼязок і спробуйте ще раз.
          </Empty>
        ) : !data ? (
          <Empty pose="katehorii" title="Бібліотека скоро буде">
            Сервер ще на старій версії. Після оновлення розділ запрацює сам.
          </Empty>
        ) : books.length === 0 ? (
          <>
            <Empty pose="katehorii" title="Які книжки є вдома?" action={{ label: "Сканувати штрихкод", onClick: () => setScanning(true) }}>
              Додайте першу: штрихкодом зі звороту чи кнопкою «+». Потім у книгарні буде видно, що вже є.
            </Empty>
            <GoalSection />
          </>
        ) : (
          <>
            <SearchField value={query} onChange={setQuery} label="Пошук книжок" placeholder="Назва, автор, полиця чи ISBN" />
            {!query && scanRow}
            {filters.length > 0 && (
              <ChipRow role="group" aria-label="Які книжки показати">
                <Chip $active={!filter} onClick={() => setFilter("")}>
                  Усі
                </Chip>
                {filters.map((f) => (
                  <Chip key={f.value} $active={filter === f.value} onClick={() => setFilter(filter === f.value ? "" : f.value)}>
                    {f.label}
                  </Chip>
                ))}
              </ChipRow>
            )}
            {plain && (
              <Group>
                <Row
                  onClick={() => setReading(true)}
                  title="Читання"
                  subtitle={stats.read > 0 || stats.bought > 0 ? `У ${year}: прочитано ${stats.read}, куплено ${stats.bought}` : "Підсумок року й читацькі цілі"}
                  chevron
                />
              </Group>
            )}
            {groupBooks(found, sort).map((group, i) => (
              <Section key={group.label} caption={group.label} action={i === 0 && <SortPick onClick={() => setSortOpen(true)} label={BOOK_SORTS.find((s) => s.value === sort)?.label} />}>
                <Group>{group.books.map(row)}</Group>
              </Section>
            ))}
            {found.length === 0 &&
              (query ? (
                <Empty pose="poshuk" title="Такої у вас немає" action={{ label: "Додати книжку", onClick: () => setDraft(wanted ? { isbn: wanted } : { title: query.trim() }) }} />
              ) : (
                <NothingFound />
              ))}
          </>
        )}
      </Body>

      <ConfirmSheet
        open={sortOpen}
        onOpenChange={setSortOpen}
        message="Порядок книжок"
        actions={BOOK_SORTS.map((s) => ({ label: s.value === sort ? `✓ ${s.label}` : s.label, onSelect: () => setSort(s.value) }))}
      />
      <ConfirmSheet
        open={!!missing}
        onOpenChange={(open) => !open && setMissing("")}
        message="Цієї книжки у вас немає"
        actions={[
          { label: "Додати в бібліотеку", onSelect: () => setDraft({ isbn: missing }) },
          { label: "Сканувати іншу", onSelect: () => setScanning(true) },
        ]}
      />
      {reading && (
        <Sheet open onOpenChange={setReading} title="Читання" cancelLabel="Закрити">
          <Section title={`У ${year} році`}>
            <Group>
              <Row title="Прочитано" subtitle={users.length > 1 ? "Усією родиною" : undefined} trailing={<Amount>{stats.read}</Amount>} />
              <Row
                title="Куплено"
                subtitle={stats.bought > 0 ? `${booksCount(stats.bought)}, з них прочитано ${stats.boughtAndRead}` : undefined}
                trailing={<Amount>{stats.spent > 0 ? formatMoney(stats.spent, currency, language, false) : stats.bought}</Amount>}
              />
            </Group>
          </Section>
          <GoalSection />
        </Sheet>
      )}
      {scanning && <Scanner onFound={scanned} onClose={() => setScanning(false)} />}
      {draft && <BookSheet draft={draft} onClose={closeForm} onSaved={(b) => navigate(`/assets/books/${b.id}`)} />}
    </Page>
  );
}
