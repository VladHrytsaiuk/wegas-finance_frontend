import { useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";

import { getUsersApi } from "../services/apiUsers";
import { useUserRole } from "./useUserRole";

// Чиї гроші показуємо: усієї сімʼї, свої чи іншої людини з родини. Людина — це
// її рахунки, хто б не вносив операцію. Вибір один на Огляд, Операції, Рахунки й
// Статистику і памʼятається на цьому пристрої.

/** "family", "mine" або ID людини. */
export type MoneyScope = string;

const KEY = "money_scope";
const listeners = new Set<() => void>();
const read = (): MoneyScope => localStorage.getItem(KEY) || "family";
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export function setMoneyScope(scope: MoneyScope) {
  localStorage.setItem(KEY, scope);
  listeners.forEach((notify) => notify());
}

export function useMoneyScope() {
  const saved = useSyncExternalStore(subscribe, read);
  const { user, role } = useUserRole();
  const { data: members = [] } = useQuery({ queryKey: ["users"], queryFn: getUsersApi });
  // Дитина й так бачить лише своє, а одному вибирати нема з чого.
  const canSwitch = !!user && role !== "child" && members.length > 1;
  const people = canSwitch ? members.filter((m) => m.id !== user.id) : [];
  const isMine = canSwitch && (saved === "mine" || saved === user.id);
  // Людина могла вийти з родини: тоді знову вся сімʼя.
  const person = people.find((m) => m.id === saved);
  return {
    canSwitch,
    scope: (isMine ? "mine" : (person?.id ?? "family")) as MoneyScope,
    isMine,
    /** Інша людина, чиї гроші показано. */
    person,
    /** Решта родини: на кого ще можна переключитись. */
    people,
    /** ID для параметра owner; undefined — уся сімʼя. */
    owner: isMine ? user.id : person?.id,
  };
}
