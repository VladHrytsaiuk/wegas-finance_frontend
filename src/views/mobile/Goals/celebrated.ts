// Кожну закриту ціль святкуємо один раз на цьому пристрої.

const STORAGE = "goals_celebrated";

function read(): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE) ?? "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

export const wasCelebrated = (goalId: string) => read().includes(goalId);

export function markCelebrated(goalId: string) {
  if (!wasCelebrated(goalId)) localStorage.setItem(STORAGE, JSON.stringify([...read(), goalId].slice(-100)));
}
