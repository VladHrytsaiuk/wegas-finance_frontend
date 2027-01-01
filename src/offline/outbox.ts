import { useSyncExternalStore } from "react";
import axios from "axios";

import api from "../services/Axios";
import { usedTemplateApi } from "../services/apiTemplates";
import { isConnectionError } from "../services/connection";
import type { ShoppingItem } from "../services/apiShopping";
import type { OperationDraft } from "../views/mobile/AddSheet/draft";
import { erase, readAll, write } from "./db";

// Черга ненадісланого. Нова операція спершу лягає сюди, а вже потім іде на сервер,
// тож ні обрив звʼязку, ні закритий застосунок її не гублять. Номер запису дає
// телефон: якщо відповідь загубилась дорогою, сервер упізнає повтор і вдруге
// нічого не запише.

/** Незалежні черги: довге фото чека не тримає галочок у покупках. */
export type Lane = "operations" | "shopping";
const LANES: Lane[] = ["operations", "shopping"];

export interface OutboxFile {
  name: string;
  type: string;
  buffer: ArrayBuffer;
}

/** Що зробить запис зі списком покупок, коли дійде: доти показуємо це самі. */
export type ShoppingChange =
  | { op: "add"; listId: string; item: ShoppingItem }
  | { op: "patch"; id: string; patch: Partial<Pick<ShoppingItem, "name" | "is_bought" | "maybe_name">> }
  | { op: "delete"; id: string }
  | { op: "clear"; listId: string };

export interface OutboxEntry {
  id: string;
  userId: string;
  lane: Lane;
  createdAt: number;
  method: "post" | "put" | "delete";
  url: string;
  json?: object;
  files?: OutboxFile[];
  fileField?: "file" | "files";
  /** Пробували надіслати, коли мережа ніби була: сервер міг уже записати. */
  tried?: boolean;
  /** Сервер відмовив: чекає на людину. */
  error?: string;
  /** Рядок у списку «Чекають на звʼязок». */
  view?: { title: string; subtitle: string; amount: number; currency: string; sign: "+" | "−" | "" };
  /** Щоб відкрити форму знову. Файли — окремо, у files. */
  draft?: OperationDraft;
  /** Скільки перших файлів належать новій речі, решта — фото операції. */
  assetFiles?: number;
  templateId?: string;
  shopping?: ShoppingChange;
}

export type NewEntry = Omit<OutboxEntry, "userId" | "createdAt" | "tried" | "error" | "files"> & { files?: File[] };

const REPLY_LIMIT = 20_000;
const UPLOAD_LIMIT = 90_000;
/** Довше людина перед формою не чекає: далі запис іде у фоні. */
const PATIENCE = 8_000;
const PATIENCE_WITH_FILES = 25_000;

let entries: OutboxEntry[] = [];
const listeners = new Set<() => void>();
const settled = new Set<(result: { sent: number; rejected: number; lane: Lane }) => void>();
const results = new Map<string, unknown>();
const failures = new Map<string, unknown>();
/** Хтось чекає на відповідь перед екраном, тож помилку покаже форма. */
const watched = new Set<string>();
const turns = new Map<Lane, Promise<void>>();
/** Ще не лягли у сховище. */
const unsaved = new Set<string>();
/** Надіслані й прибрані: сховище могло ще не встигнути їх стерти. */
const gone = new Set<string>();

const currentUser = () => localStorage.getItem("user_id") ?? "";

function change(next: OutboxEntry[]) {
  entries = next;
  cached = undefined;
  listeners.forEach((notify) => notify());
}

async function persist(entry: OutboxEntry): Promise<boolean> {
  if (gone.has(entry.id)) return true;
  change([...entries.filter((e) => e.id !== entry.id), entry].sort((a, b) => a.createdAt - b.createdAt));
  try {
    await write("outbox", [entry]);
    return true;
  } catch {
    return false;
  }
}

async function drop(id: string) {
  gone.add(id);
  change(entries.filter((e) => e.id !== id));
  await erase("outbox", [id]).catch(() => undefined);
}

/** Інша вкладка могла вже дещо надіслати або додати. */
async function reload() {
  try {
    const saved = (await readAll<OutboxEntry>("outbox")).filter((e) => !gone.has(e.id));
    const known = new Set(saved.map((e) => e.id));
    // Чого немає у сховищі, те тримаємо в памʼяті: воно могло не записатись.
    change([...saved, ...entries.filter((e) => !known.has(e.id) && unsaved.has(e.id))].sort((a, b) => a.createdAt - b.createdAt));
  } catch {
    // Сховища немає: працюємо з тим, що в памʼяті.
  }
}

const reason = (error: unknown): string =>
  (axios.isAxiosError(error) && error.response?.data?.error) || "Сервер не прийняв запис";

function request(entry: OutboxEntry) {
  let data: object | undefined = entry.json;
  if (entry.files?.length) {
    const form = new FormData();
    form.append("json", JSON.stringify(entry.json ?? {}));
    for (const file of toFiles(entry.files)) form.append(entry.fileField ?? "files", file);
    data = form;
  }
  return api.request({ method: entry.method, url: entry.url, data, timeout: entry.files?.length ? UPLOAD_LIMIT : REPLY_LIMIT });
}

export const toFiles = (files: OutboxFile[] = []) => files.map((f) => new File([f.buffer], f.name, { type: f.type }));

async function drain(lane: Lane) {
  await reload();
  const userId = currentUser();
  let sent = 0;
  let rejected = 0;
  for (;;) {
    const entry = entries.find((e) => e.lane === lane && e.userId === userId && !e.error);
    // Вийшли з акаунта посеред черги: решта чекає на свого власника.
    if (!entry || !localStorage.getItem("token") || currentUser() !== userId) break;
    try {
      if (navigator.onLine && !entry.tried) await persist({ ...entry, tried: true });
      const response = await request(entry);
      // Не вийшло — нагадування просто лишиться, операцію вже записано.
      if (entry.templateId) await usedTemplateApi(entry.templateId).catch(() => undefined);
      if (watched.has(entry.id)) results.set(entry.id, response.data);
      else sent++;
      await drop(entry.id);
    } catch (error) {
      if (isConnectionError(error) || (axios.isAxiosError(error) && [401, 429].includes(error.response?.status ?? 0))) break;
      if (watched.has(entry.id)) {
        failures.set(entry.id, error);
        await drop(entry.id);
      } else if (lane === "shopping") {
        // Пункт чи список уже прибрав хтось інший: повторювати нічого.
        await drop(entry.id);
        sent++;
      } else {
        await persist({ ...entry, tried: true, error: reason(error) });
        rejected++;
      }
    }
  }
  if (sent || rejected) settled.forEach((notify) => notify({ sent, rejected, lane }));
}

/** Кожна черга рухається по одному, і лише в одній вкладці водночас. */
function run(lane: Lane): Promise<void> {
  const work = async () => {
    if (navigator.locks) await navigator.locks.request(`outbox-${lane}`, () => drain(lane));
    else await drain(lane);
  };
  const turn = (turns.get(lane) ?? Promise.resolve()).then(work, work).catch((error) => console.error("Outbox stopped:", error));
  turns.set(lane, turn);
  return turn;
}

export const flushOutbox = () => Promise.all(LANES.map(run)).then(() => undefined);

export type Submitted<T> = { sent: true; data: T } | { sent: false };

/**
 * Записати й надіслати. `sent: false` — запис чекає на пристрої й піде сам.
 * Відмова сервера повертається помилкою, як від звичайного запиту.
 */
export async function submit<T = unknown>(entry: NewEntry, onStored?: () => void): Promise<Submitted<T>> {
  const files = await Promise.all(
    (entry.files ?? []).map(async (f) => ({ name: f.name, type: f.type, buffer: await f.arrayBuffer() })),
  );
  const { id, lane } = entry;
  watched.add(id);
  unsaved.add(id);
  const stored = await persist({ ...entry, files: files.length ? files : undefined, userId: currentUser(), createdAt: Date.now() });
  if (stored) {
    unsaved.delete(id);
    onStored?.();
    // Просимо систему не прибирати сховище, коли на пристрої мало місця.
    void navigator.storage?.persist?.().catch(() => undefined);
  }

  const attempt = run(lane);
  // Без сховища запис живий, лише поки людина чекає: тоді чекаємо до кінця.
  await (stored
    ? Promise.race([attempt, new Promise((resolve) => setTimeout(resolve, files.length ? PATIENCE_WITH_FILES : PATIENCE))])
    : attempt);
  watched.delete(id);
  unsaved.delete(id);

  if (failures.has(id)) {
    const error = failures.get(id);
    failures.delete(id);
    throw error;
  }
  if (results.has(id)) {
    const data = results.get(id) as T;
    results.delete(id);
    return { sent: true, data };
  }
  if (!stored) {
    await drop(id);
    throw new Error("Немає звʼязку із сервером. Спробуйте ще раз.");
  }
  return { sent: false };
}

/** Прибрати запис, поки його не надіслано. */
export const discard = (id: string) => drop(id);

/** Спробувати ще раз те, у чому сервер відмовив. */
export async function resend(id: string) {
  const entry = entries.find((e) => e.id === id);
  if (entry) await persist({ ...entry, error: undefined });
  await run(entry?.lane ?? "operations");
}

/** Виправити можна те, чого на сервері точно немає. */
export const canEdit = (entry: OutboxEntry) => !!entry.draft && (!!entry.error || !entry.tried);

export function onSettled(listener: (result: { sent: number; rejected: number; lane: Lane }) => void) {
  settled.add(listener);
  return () => void settled.delete(listener);
}

export const startOutbox = () => reload();

let cached: OutboxEntry[] | undefined;
let cachedFor = "";

/** Записи людини, яка зараз увійшла. */
export function pendingEntries(): OutboxEntry[] {
  const userId = currentUser();
  if (!cached || cachedFor !== userId) {
    cachedFor = userId;
    cached = entries.filter((e) => e.userId === userId);
  }
  return cached;
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const useOutbox = () => useSyncExternalStore(subscribe, pendingEntries);
/** Лише операції й фото чеків: галочки в покупках видно в самому списку. */
export const useWaitingOperations = () => useOutbox().filter((e) => e.lane === "operations");
