import type { CredentialCreationOptionsJSON, CredentialRequestOptionsJSON } from "@github/webauthn-json";
import {
  create,
  get,
  parseCreationOptionsFromJSON,
  parseRequestOptionsFromJSON,
} from "@github/webauthn-json/browser-ponyfill";

// Face ID, Touch ID, Windows Hello: усе, що стосується самого пристрою. Запити до
// сервера — у services/apiPasskeys, замок застосунку — у utils/appLock.

// ── Чи вміє цей пристрій ────────────────────────────────────────────────

const supported = typeof window !== "undefined" && !!window.PublicKeyCredential;

const agent = typeof navigator === "undefined" ? "" : navigator.userAgent;
const isPhone = /iPhone/.test(agent);
const isPad = /iPad/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1);

/** Чи є тут Face ID, відбиток або Windows Hello, увімкнені в системі. */
export async function hasBiometrics(): Promise<boolean> {
  if (!supported) return false;
  // Без звʼязки iCloud Safari відповідає «ні», хоча ключ створює й приймає.
  if (isPhone || isPad) return true;
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

/** Назва, яку людина бачить у системі. Для «Увійти з …». */
export function biometricName(): string | null {
  // iPhone із кнопкою «Додому» мають екран до 736 пунктів заввишки.
  if (isPhone) return Math.max(screen.width, screen.height) <= 736 ? "Touch ID" : "Face ID";
  if (isPad) return null;
  if (/Macintosh/.test(agent)) return "Touch ID";
  if (/Windows/.test(agent)) return "Windows Hello";
  return null;
}

// ── Памʼятка: на цьому пристрої ключ увімкнено ──────────────────────────
// Лишається після виходу: саме тоді вона й потрібна, щоб показати кнопку.

const HINT = "passkey-here";

export interface PasskeyHint {
  userId: string;
  ids: string[];
}

export function readHint(): PasskeyHint | null {
  try {
    const hint = JSON.parse(localStorage.getItem(HINT) ?? "null");
    return hint?.userId && Array.isArray(hint.ids) && hint.ids.length ? hint : null;
  } catch {
    return null;
  }
}

export function saveHint(userId: string, ids: string[]) {
  localStorage.setItem(HINT, JSON.stringify({ userId, ids }));
}

export function clearHint() {
  localStorage.removeItem(HINT);
}

/** Памʼятка саме цієї людини: телефон у родині може бути спільним. */
export function hintFor(userId?: string | null): PasskeyHint | null {
  const hint = readHint();
  return hint && hint.userId === userId ? hint : null;
}

// ── Запит до системи ────────────────────────────────────────────────────

let pending: AbortController | null = null;

/**
 * Одночасно система тримає лише один запит. Після згортання застосунку iOS іноді
 * не відповідає на нього зовсім, тож новий дотик скасовує попередній, а не чекає.
 */
async function ask<T>(request: (signal: AbortSignal) => Promise<T>): Promise<T> {
  pending?.abort();
  const mine = new AbortController();
  pending = mine;
  try {
    return await request(mine.signal);
  } catch (error) {
    if (!(error instanceof Error) || error.name !== "OperationError" || mine.signal.aborted) throw error;
    // Попередній запит ще закривається.
    await new Promise((resolve) => setTimeout(resolve, 350));
    return await request(mine.signal);
  } finally {
    if (pending === mine) pending = null;
  }
}

const onDevice = (ids: string[]): NonNullable<NonNullable<CredentialRequestOptionsJSON["publicKey"]>["allowCredentials"]> =>
  ids.map((id) => ({ id, type: "public-key", transports: ["internal"] }));

export const createPasskey = (options: CredentialCreationOptionsJSON) =>
  ask(async (signal) => (await create({ ...parseCreationOptionsFromJSON(options), signal })).toJSON());

/** `ids` — ключі саме цього пристрою: з ними система не пропонує QR-код і чужі ключі. */
export const askPasskey = (options: CredentialRequestOptionsJSON, ids: string[] = []) =>
  ask(async (signal) => {
    const { publicKey } = options;
    const request =
      publicKey && ids.length ? { ...options, publicKey: { ...publicKey, allowCredentials: onDevice(ids) } } : options;
    return (await get({ ...parseRequestOptionsFromJSON(request), signal })).toJSON();
  });

const USER_VERIFIED = 0x04;

/** Підтвердити обличчям без сервера: працює й без інтернету. */
export async function confirmHere(ids: string[]): Promise<boolean> {
  const challenge = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  const answer = await ask((signal) => {
    const request = parseRequestOptionsFromJSON({
      publicKey: {
        challenge,
        allowCredentials: onDevice(ids),
        userVerification: "required",
      },
    });
    return get({ ...request, signal });
  });
  const flags = new Uint8Array((answer.response as AuthenticatorAssertionResponse).authenticatorData)[32];
  return ids.includes(answer.id) && (flags & USER_VERIFIED) !== 0;
}

/** Сказати звʼязці паролів, що ключ більше не діє (Safari 26, Chrome 132). */
export function forgetInKeychain(id: string) {
  const api = window.PublicKeyCredential as unknown as {
    signalUnknownCredential?: (options: { rpId: string; credentialId: string }) => Promise<void>;
  };
  api?.signalUnknownCredential?.({ rpId: location.hostname, credentialId: id }).catch(() => {});
}

export const isCancelled = (error: unknown) =>
  error instanceof Error && (error.name === "NotAllowedError" || error.name === "AbortError");
