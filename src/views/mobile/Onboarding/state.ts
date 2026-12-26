import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";

import { useUserRole } from "../../../hooks/useUserRole";

// Знайомство з застосунком: що людина вже бачила. Памʼятаємо на пристрої й окремо
// для кожного акаунта. Саме вмикається лише після реєстрації; решта кличе його з
// «Налаштувань».

export interface OnboardingState {
  /** Показати привітання. */
  welcome?: boolean;
  /** Картка «Перші кроки» в Огляді. */
  steps?: boolean;
  /** Кроки, які не видно з даних: пройдені підказки Огляду, клавіші, ярлик. */
  done?: string[];
  /** Привітання в інвестиціях уже було. */
  invest?: boolean;
}

/** Подія, за якою оболонка відкриває «Нову операцію», як за кнопкою «+». */
export const ADD_EVENT = "wegas:add";
export const NEW_ACCOUNT = "onb_new";
const storageKey = (userId: string) => `onb:${userId}`;

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
};

const read = (userId: string): OnboardingState => {
  try {
    return JSON.parse(localStorage.getItem(storageKey(userId)) ?? "{}") ?? {};
  } catch {
    return {};
  }
};

function write(userId: string, patch: OnboardingState) {
  localStorage.setItem(storageKey(userId), JSON.stringify({ ...read(userId), ...patch }));
  listeners.forEach((listener) => listener());
}

export function useOnboarding() {
  const { user, isStartupper } = useUserRole();
  const userId: string = user?.id ?? "";
  const email: string = user?.email?.toLowerCase() ?? "";

  const raw = useSyncExternalStore(subscribe, () => (userId ? (localStorage.getItem(storageKey(userId)) ?? "") : ""));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const state = useMemo(() => (userId ? read(userId) : {}), [userId, raw]);

  useEffect(() => {
    if (!userId || !email || localStorage.getItem(NEW_ACCOUNT) !== email) return;
    localStorage.removeItem(NEW_ACCOUNT);
    write(userId, { welcome: true, steps: true, done: [] });
  }, [userId, email]);

  const update = useCallback((patch: OnboardingState) => userId && write(userId, patch), [userId]);
  const complete = useCallback(
    (step: string) => {
      if (!userId) return;
      const done = read(userId).done ?? [];
      if (!done.includes(step)) write(userId, { done: [...done, step] });
    },
    [userId],
  );
  /** «Як тут усе працює»: усе спочатку. */
  const restart = useCallback(() => update({ welcome: true, steps: true, done: [], invest: false }), [update]);

  return { ready: !!userId, state, user, isStartupper, update, complete, restart };
}
