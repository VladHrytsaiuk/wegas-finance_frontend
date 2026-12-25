// Останній відомий профіль і налаштування на цьому пристрої: з ними застосунок
// малюється одразу, а свіжі дані приходять слідом. Знімок належить конкретному
// акаунту; без входу або під іншим акаунтом він не читається.

const PREFIX = "snapshot:";

export function readSnapshot<T>(name: string): T | undefined {
  try {
    const userId = localStorage.getItem("user_id");
    const raw = localStorage.getItem(PREFIX + name);
    if (!raw) return undefined;
    const saved = JSON.parse(raw) as { userId: string; data: T };
    if (userId && localStorage.getItem("token") && saved.userId === userId) return saved.data;
    localStorage.removeItem(PREFIX + name);
  } catch {
    // Без знімка просто дочекаємось сервера.
  }
  return undefined;
}

export function writeSnapshot(name: string, data: unknown) {
  try {
    const userId = localStorage.getItem("user_id");
    if (userId && localStorage.getItem("token")) {
      localStorage.setItem(PREFIX + name, JSON.stringify({ userId, data }));
    }
  } catch {
    // Немає місця чи доступу: не критично.
  }
}

export function clearSnapshot(name: string) {
  try {
    localStorage.removeItem(PREFIX + name);
  } catch {
    // Сховище недоступне: там нічого й немає.
  }
}

export function clearSnapshots() {
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(PREFIX)) localStorage.removeItem(key);
    }
  } catch {
    // Сховище недоступне: там нічого й немає.
  }
}
