import { useSyncExternalStore } from "react";

// Поради, які людина закрила або вже подивилась. Памʼятає пристрій.

const STORAGE = "hasyk_tips_hidden";
const listeners = new Set<() => void>();

function read(): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE) ?? "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}
let hidden = read();

function save(next: string[]) {
  hidden = next;
  try {
    localStorage.setItem(STORAGE, JSON.stringify(hidden));
  } catch {
    // Памʼять пристрою повна: до перезавантаження порада й так схована.
  }
  listeners.forEach((listener) => listener());
}

export function hideTip(key: string) {
  if (!hidden.includes(key)) save([...hidden, key].slice(-60));
}

export const showTips = (keys: string[]) => save(hidden.filter((key) => !keys.includes(key)));

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const useHiddenTips = () => useSyncExternalStore(subscribe, () => hidden);
