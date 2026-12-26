import { useSyncExternalStore } from "react";

// «Сховати суми»: залишки на рахунках, цілях і в інвестиціях стають крапками, щоб
// показати екран комусь або зробити скрін. Витрати й доходи лишаються видимими.
// Вибір належить пристрою, а не акаунту: на іншому телефоні суми видно.

const KEY = "amounts_hidden";
const listeners = new Set<() => void>();

function read() {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}
let hidden = read();

const notify = () => listeners.forEach((listener) => listener());

export function setAmountsHidden(next: boolean) {
  hidden = next;
  try {
    if (next) localStorage.setItem(KEY, "1");
    else localStorage.removeItem(KEY);
  } catch {
    // Без сховища діє до перезапуску.
  }
  notify();
}

function subscribe(listener: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    hidden = read();
    listener();
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Чи сховано суми. Екран із кнопкою-оком підписується, щоб перемалюватися. */
export const useAmountsHidden = () => useSyncExternalStore(subscribe, () => hidden);

/** Готовий текст суми, що показує залишок: «12 300,50 ₴» або «•••• ₴». */
export function balanceText(text: string) {
  if (!hidden) return text;
  const currency = text.match(/[\s\u00a0]([^\d\s\u00a0]+)$/)?.[1];
  return currency ? `••••\u00a0${currency}` : "••••";
}
