// Сховище на пристрої для роботи без мережі (IndexedDB): черга ненадісланого й
// останні побачені екрани. localStorage замалий для цього й не тримає фото.

export type StoreName = "outbox" | "queries";

const NAME = "wegas-offline";
const VERSION = 1;

let opening: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(NAME, VERSION);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("outbox", { keyPath: "id" });
      request.result.createObjectStore("queries", { keyPath: "id" });
    };
    request.onsuccess = () => {
      const db = request.result;
      // iOS закриває базу, коли застосунок довго згорнутий: відкриємо наново.
      db.onclose = () => (opening = null);
      db.onversionchange = () => {
        db.close();
        opening = null;
      };
      resolve(db);
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("IndexedDB is blocked"));
  }).catch((error) => {
    opening = null;
    throw error;
  });
  return opening;
}

async function run<T>(name: StoreName, mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T> | void) {
  const attempt = async () => {
    const db = await openDb();
    return new Promise<T | undefined>((resolve, reject) => {
      const tx = db.transaction(name, mode);
      const request = work(tx.objectStore(name));
      tx.oncomplete = () => resolve(request ? request.result : undefined);
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  };
  try {
    return await attempt();
  } catch (error) {
    if (!(error instanceof DOMException) || error.name !== "InvalidStateError") throw error;
    opening = null;
    return attempt();
  }
}

export const readAll = async <T>(name: StoreName): Promise<T[]> =>
  ((await run(name, "readonly", (store) => store.getAll())) as T[] | undefined) ?? [];

export const write = (name: StoreName, records: { id: string }[]) =>
  run(name, "readwrite", (store) => records.forEach((record) => void store.put(record)));

export const erase = (name: StoreName, ids: string[]) =>
  run(name, "readwrite", (store) => ids.forEach((id) => void store.delete(id)));

export const eraseAll = (name: StoreName) => run(name, "readwrite", (store) => void store.clear());
