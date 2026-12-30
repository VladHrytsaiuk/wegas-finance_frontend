// Подарунок за QR-кодом. Вміст лежить на сайті зашифрованим (public/gift-box.bin), ключ —
// лише в адресі після «#»: туди, де його бачив би сервер, він не потрапляє.

/** Відповіді, з яких у WEGAS з'являться справжні записи. */
export interface GiftAnswers {
  trip: string;
  /** Гривні; 0 — суму не назвали. */
  amount: number;
  wishes: string[];
  basket: string[];
  letter: string;
}

export interface GiftState {
  key: string;
  step: number;
  answers: Record<string, unknown>;
  /** Квест пройдено: лишилось забрати. */
  gift?: GiftAnswers;
  claimed?: boolean;
  later?: boolean;
}

export interface GiftBox {
  html: string;
  photo: string;
  hello: string;
  bye: string;
  byeText: string;
}

const STORE = "wegas_gift";

export function readGift(): GiftState | null {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? "null") as GiftState | null;
  } catch {
    return null;
  }
}

export function writeGift(state: GiftState) {
  try {
    localStorage.setItem(STORE, JSON.stringify(state));
  } catch {
    // Немає місця чи приватний режим: квест працює, лише не пам'ятає кроку.
  }
}

/** Після входу повертаємо до подарунка, якщо по нього й заходили. */
export function giftWaits() {
  const state = readGift();
  return !!state?.gift && !state.claimed && !state.later;
}

const bytes = (base64url: string) =>
  Uint8Array.from(atob(base64url.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));

export async function openBox(key: string): Promise<GiftBox> {
  const response = await fetch("/gift-box.bin");
  if (!response.ok) throw new Error(String(response.status));
  const file = await response.arrayBuffer();
  const secret = await crypto.subtle.importKey("raw", bytes(key), "AES-GCM", false, ["decrypt"]);
  const data = await crypto.subtle.decrypt({ name: "AES-GCM", iv: file.slice(0, 12) }, secret, file.slice(12));
  return JSON.parse(new TextDecoder().decode(data)) as GiftBox;
}

const list = (value: unknown) =>
  Array.isArray(value) ? value.filter((v): v is string => typeof v === "string" && !!v.trim()).map((v) => v.trim().slice(0, 80)).slice(0, 12) : [];
const text = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");

export function toAnswers(raw: unknown): GiftAnswers {
  const from = (raw ?? {}) as Record<string, unknown>;
  const amount = Number(from.amount);
  return {
    trip: text(from.trip, 80),
    amount: amount > 0 && amount < 1e8 ? Math.round(amount) : 0,
    wishes: list(from.wishes),
    basket: list(from.basket),
    letter: text(from.letter, 2000),
  };
}
