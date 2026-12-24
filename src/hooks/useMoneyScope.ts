import { useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";

import { getUsersApi } from "../services/apiUsers";
import { useUserRole } from "./useUserRole";

// Чиї гроші показуємо: усієї сімʼї чи лише свої. «Моє» — рахунки, де власник ви,
// хто б не вносив операцію. Вибір один на Огляд, Операції, Рахунки й Статистику
// і памʼятається на цьому пристрої.

export type MoneyScope = "family" | "mine";

const KEY = "money_scope";
const listeners = new Set<() => void>();
const read = (): MoneyScope => (localStorage.getItem(KEY) === "mine" ? "mine" : "family");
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
  const isMine = saved === "mine" && canSwitch;
  return {
    canSwitch,
    scope: (isMine ? "mine" : "family") as MoneyScope,
    isMine,
    /** ID для параметра owner; undefined — уся сімʼя. */
    owner: isMine ? user.id : undefined,
  };
}
