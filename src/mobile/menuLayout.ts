import type { MenuLayout } from "../services/apiSettings";

// Свої розділи: до трьох закріплених стоять першими, прибрані в меню не показуються.
// Самі розділи працюють і далі: на них ведуть посилання з «Огляду» та адреси.

export const MAX_PINNED = 3;

export function arrangeMenu<T extends { to: string }, Rest extends object>(groups: (Rest & { items: T[] })[], menu?: MenuLayout) {
  const pinnedTo = menu?.pinned ?? [];
  const away = new Set([...pinnedTo, ...(menu?.hidden ?? [])]);
  const all = groups.flatMap((group) => group.items);
  return {
    pinned: pinnedTo.map((to) => all.find((item) => item.to === to)).filter((item): item is T => !!item),
    groups: groups.map((group) => ({ ...group, items: group.items.filter((item) => !away.has(item.to)) })),
  };
}
