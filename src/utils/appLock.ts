import { hintFor } from "./passkey";

// Замок застосунку: після перерви просимо Face ID, перш ніж показати гроші. Це замок
// на екрані, а не шифрування: він від чужих очей, коли телефон лежить розблокований.

const CONFIG = "app-lock";
const SEEN = "app-lock-seen";

/** Перезавантаження сторінки (оновлення застосунку) — не перерва. */
const GRACE = 10_000;

export type LockAfter = "off" | "0" | "5" | "15";

export function readLock(userId?: string | null): LockAfter {
  try {
    const config = JSON.parse(localStorage.getItem(CONFIG) ?? "null");
    if (!userId || config?.userId !== userId || !hintFor(userId)) return "off";
    return ["0", "5", "15"].includes(config.after) ? config.after : "off";
  } catch {
    return "off";
  }
}

export function saveLock(userId: string, after: LockAfter) {
  if (after === "off") localStorage.removeItem(CONFIG);
  else localStorage.setItem(CONFIG, JSON.stringify({ userId, after }));
  touchLock();
}

/** Застосунок щойно був перед очима: перерву рахуємо звідси. */
export function touchLock() {
  localStorage.setItem(SEEN, String(Date.now()));
}

/** Чи минула перерва, після якої треба підтвердити, що це власник. */
export function lockDue(userId?: string | null): boolean {
  const after = readLock(userId);
  if (after === "off") return false;
  const away = Date.now() - Number(localStorage.getItem(SEEN) ?? 0);
  // Годинник, переведений назад, не має відмикати замок.
  return away < 0 || away >= Math.max(Number(after) * 60_000, GRACE);
}
