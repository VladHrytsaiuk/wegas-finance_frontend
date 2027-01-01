import { format, parseISO } from "date-fns";
import { uk } from "date-fns/locale";

import { plural } from "../../../mobile/plural";
import { matches } from "../../../mobile/search";
import type { Book, BookReader, ReadingStatus } from "../../../services/apiBooks";
import { validEan13 } from "./ean13";

// Логіка бібліотеки без розмітки: пошук, порядок, статуси, підсумок року.

export const STATUSES: { value: ReadingStatus; label: string }[] = [
  { value: "want", label: "Хочу" },
  { value: "reading", label: "Читаю" },
  { value: "done", label: "Прочитано" },
];

/** Про іншу людину: «Хоче прочитати». */
export const THEIR_STATUS: Record<ReadingStatus, string> = { want: "Хоче прочитати", reading: "Читає", done: "Прочитано" };

export const LANGUAGES = [
  { value: "uk", label: "Українська" },
  { value: "en", label: "Англійська" },
  { value: "pl", label: "Польська" },
  { value: "de", label: "Німецька" },
  { value: "fr", label: "Французька" },
  { value: "other", label: "Інша" },
];
export const languageLabel = (code: string) => LANGUAGES.find((l) => l.value === code)?.label ?? (code ? "Інша" : "");

export type BookSort = "new" | "title" | "author" | "shelf";
export const BOOK_SORTS: { value: BookSort; label: string }[] = [
  { value: "new", label: "Спершу нові" },
  { value: "title", label: "За назвою" },
  { value: "author", label: "За автором" },
  { value: "shelf", label: "За полицями" },
];

export const booksCount = (n: number) => `${n} ${plural(n, "книжка", "книжки", "книжок")}`;
export const bookDay = (day: string) => format(parseISO(day), "d\u00a0MMMM", { locale: uk });
export const readingOf = (book: Book, userId?: string): BookReader | undefined => book.readers.find((r) => r.user_id === userId);

/** ISBN на 13 цифр зі штрихкоду або набраний руками; старий десятизначний теж. Інакше порожньо. */
export function toIsbn(text: string): string {
  const digits = text.replace(/[\s-]/g, "").toUpperCase().replace("Х", "X");
  if (/^97[89]\d{10}$/.test(digits)) return validEan13(digits) ? digits : "";
  if (!/^\d{9}[\dX]$/.test(digits)) return "";
  const sum = [...digits].reduce((all, c, i) => all + (c === "X" ? 10 : Number(c)) * (10 - i), 0);
  if (sum % 11) return "";
  const body = `978${digits.slice(0, 9)}`;
  return [...Array(10).keys()].map((last) => `${body}${last}`).find(validEan13) ?? "";
}

export const LENT = "lent";
/** Чипи лише для того, що справді є. */
export function bookFilters(books: Book[], userId?: string): { value: string; label: string }[] {
  const mine = books.map((b) => readingOf(b, userId)?.status);
  return [
    ...(mine.includes("reading") ? [{ value: "reading", label: "Читаю" }] : []),
    ...(mine.includes("want") ? [{ value: "want", label: "Хочу прочитати" }] : []),
    ...(mine.includes("done") ? [{ value: "done", label: "Прочитано" }] : []),
    ...(books.some((b) => b.loan) ? [{ value: LENT, label: "Не вдома" }] : []),
    ...(books.some((b) => b.owner_id === userId) && books.some((b) => b.owner_id !== userId) ? [{ value: "own", label: "Мої" }] : []),
  ];
}

export const fitsFilter = (book: Book, filter: string, userId?: string) =>
  !filter || (filter === LENT ? !!book.loan : filter === "own" ? book.owner_id === userId : readingOf(book, userId)?.status === filter);

/** Назва, автор, полиця або номер книжки. */
export function findBooks(books: Book[], query: string) {
  const isbn = toIsbn(query);
  return isbn ? books.filter((b) => b.isbn === isbn) : books.filter((b) => matches(`${b.title} ${b.author} ${b.shelf}`, query));
}

const byText = (pick: (b: Book) => string) => (a: Book, b: Book) =>
  // Порожнє — у кінець.
  Number(!pick(a)) - Number(!pick(b)) || pick(a).localeCompare(pick(b), "uk") || a.title.localeCompare(b.title, "uk");

export function groupBooks(books: Book[], sort: BookSort): { label: string; books: Book[] }[] {
  if (books.length === 0) return [];
  if (sort !== "shelf") {
    const order = sort === "title" ? byText((b) => b.title) : sort === "author" ? byText((b) => b.author) : (a: Book, b: Book) => b.created_at - a.created_at;
    return [{ label: booksCount(books.length), books: [...books].sort(order) }];
  }
  const shelves = new Map<string, Book[]>();
  for (const book of [...books].sort(byText((b) => b.shelf))) {
    const label = book.shelf || "Без полиці";
    shelves.set(label, [...(shelves.get(label) ?? []), book]);
  }
  return [...shelves].map(([label, list]) => ({ label: `${label}, ${list.length}`, books: list }));
}

/** Скільки книжок куплено цього року, на яку суму і скільки з них уже хтось прочитав. */
export function yearOf(books: Book[], year: number, value: (book: Book) => number) {
  const bought = books.filter((b) => b.purchase_date && new Date(b.purchase_date).getFullYear() === year);
  return {
    bought: bought.length,
    spent: bought.reduce((sum, b) => sum + value(b), 0),
    boughtAndRead: bought.filter((b) => b.readers.some((r) => r.status === "done")).length,
    read: books.reduce((n, b) => n + b.readers.filter((r) => r.status === "done" && r.done_at.startsWith(String(year))).length, 0),
  };
}

/** Чи схоже бажання на книжку: за назвою, групою чи крамницею. */
export const looksLikeBook = (...texts: (string | undefined)[]) =>
  texts.some((text) => !!text && /книг|книж|yakaboo|starylev|nashformat|bookclub|book-ye|ksd\.ua/i.test(text));
