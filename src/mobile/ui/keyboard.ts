import { useEffect, useRef, useState, type KeyboardEvent } from "react";

import { useIsMobile } from "../../hooks/useIsMobile";

// Клавіатура на ПК. Правила одні для всіх діалогів:
//   Tab        наступне поле (перемикач чи набір чіпів — одна зупинка, не вісім);
//   стрілки    вибір усередині списку, перемикача або чіпів;
//   Enter      у пошуку бере перший збіг, у полі зберігає форму;
//   літери     на рядку списку повертають у пошук і одразу шукають;
//   Esc        закриває й повертає туди, звідки відкрили.

const OPTION = "button[data-row]:not(:disabled), a[data-row], button[data-option]";
const FIELD =
  'input:not([type="file"], [type="checkbox"], [type="radio"], [type="hidden"], [hidden], :disabled), textarea:not(:disabled)';

const options = (box: ParentNode) => [...box.querySelectorAll<HTMLElement>(OPTION)];
const searchIn = (box: ParentNode) => box.querySelector<HTMLInputElement>('input[type="search"]');

/** Куди стати, щойно діалог відкрився: поле, інакше обране, інакше перший рядок. */
export function focusFirst(box: HTMLElement) {
  const start = box.querySelector<HTMLElement>("[data-start]");
  if (start) return start.focus({ preventScroll: true });
  const field = box.querySelector<HTMLInputElement>(FIELD);
  const chosen = box.querySelector('[data-row] [aria-label="Обрано"]')?.closest<HTMLElement>("[data-row]");
  const target = field ?? chosen ?? options(box)[0] ?? box;
  target.focus();
  // Наявне значення виділяємо: новий текст його замінює, стрілка — лишає.
  if (field instanceof HTMLInputElement && field.type === "text") field.select();
}

/** Стрілки, літери й Enter у списку діалогу. true — натискання оброблено. */
export function listKeys(e: KeyboardEvent, box: HTMLElement): boolean {
  const target = e.target as HTMLElement;
  const search = searchIn(box);
  const inSearch = target === search;
  const row = target.closest<HTMLElement>(OPTION);
  if (!inSearch && !row && target !== e.currentTarget) return false;

  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    const list = options(box);
    const at = row ? list.indexOf(row) : -1;
    // Зі сітки іконок угору лише в пошук: усередині неї ходить useRoving.
    if (e.key === "ArrowUp" && (at <= 0 || row?.hasAttribute("data-option"))) {
      if (!search || inSearch) return inSearch;
      search.focus();
      return true;
    }
    const next = list[e.key === "ArrowDown" ? at + 1 : at - 1];
    next?.focus();
    next?.scrollIntoView({ block: "nearest" });
    return !!next;
  }
  if (inSearch && e.key === "Enter" && search?.value.trim()) {
    options(box)[0]?.click();
    return true;
  }
  if (row && search && !e.metaKey && !e.ctrlKey && !e.altKey && ((e.key.length === 1 && e.key !== " ") || e.key === "Backspace")) {
    // Фокус переходить до того, як символ надрукується, тож він потрапить у пошук.
    search.focus();
  }
  return false;
}

/** Поки шукають, видно, який рядок візьме Enter. */
export function markFirstMatch(box: HTMLElement | null) {
  if (!box) return;
  const first = searchIn(box)?.value.trim() ? options(box)[0] : undefined;
  box.querySelectorAll("[data-hit]").forEach((el) => el !== first && el.removeAttribute("data-hit"));
  first?.setAttribute("data-hit", "");
}

/** Запам'ятовує, звідки відкрили діалог, і повертає туди фокус, щоб Tab ішов далі. */
export function useReturnFocus(open: boolean) {
  const isMobile = useIsMobile();
  const [wasOpen, setWasOpen] = useState(false);
  const [opener, setOpener] = useState<Element | null>(null);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setOpener(document.activeElement);
  }
  return (e: Event) => {
    if (isMobile || !(opener instanceof HTMLElement) || !opener.isConnected || opener === document.body) return;
    e.preventDefault();
    opener.focus({ preventScroll: true });
  };
}

const roved = (box: HTMLElement) => [...box.querySelectorAll<HTMLElement>("button:not(:disabled), a")];

/** Сусід за стрілкою: ліворуч і праворуч — за порядком, вгору й униз — за місцем на екрані. */
function neighbour(list: HTMLElement[], from: HTMLElement, key: string): HTMLElement | undefined {
  const at = list.indexOf(from);
  if (key === "ArrowRight") return list[at + 1] ?? list[0];
  if (key === "ArrowLeft") return list[at - 1] ?? list[list.length - 1];
  if (key === "Home") return list[0];
  if (key === "End") return list[list.length - 1];
  if (key !== "ArrowDown" && key !== "ArrowUp") return undefined;
  const own = from.getBoundingClientRect();
  let best: { item: HTMLElement; dy: number; dx: number } | undefined;
  for (const item of list) {
    const box = item.getBoundingClientRect();
    const dy = key === "ArrowDown" ? box.top - own.top : own.top - box.top;
    if (dy < 4) continue;
    const dx = Math.abs(box.left + box.width / 2 - own.left - own.width / 2);
    if (!best || dy < best.dy - 4 || (dy < best.dy + 4 && dx < best.dx)) best = { item, dy, dx };
  }
  return best?.item;
}

/**
 * Набір кнопок як одна зупинка Tab: усередині ходять стрілками.
 * choose — стрілка одразу обирає (перемикач), а не лише переводить фокус.
 */
export function useRoving<T extends HTMLElement>(choose = false) {
  const ref = useRef<T>(null);
  const isMobile = useIsMobile();

  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    const list = roved(box);
    if (isMobile) return list.forEach((item) => item.removeAttribute("tabindex"));
    const stop =
      list.find((item) => item === document.activeElement) ??
      list.find((item) => item.getAttribute("aria-pressed") === "true") ??
      list[0];
    list.forEach((item) => (item.tabIndex = item === stop ? 0 : -1));
  });

  const onKeyDown = (e: KeyboardEvent<T>) => {
    if (isMobile || e.metaKey || e.ctrlKey || e.altKey || !ref.current) return;
    const from = (e.target as HTMLElement).closest<HTMLElement>("button, a");
    if (!from) return;
    const list = roved(ref.current);
    const next = neighbour(list, from, e.key);
    if (!next || next === from) return;
    e.preventDefault();
    e.stopPropagation();
    list.forEach((item) => (item.tabIndex = item === next ? 0 : -1));
    next.focus();
    if (choose) next.click();
  };

  return { ref, onKeyDown };
}
