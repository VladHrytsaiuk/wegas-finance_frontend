import type { InboxEntry } from "../../../services/apiInbox";

// Пачка чеків: кілька файлів одночасно, кожен незалежно від решти.

/** Стільки файлів вантажимо одночасно: швидше, ніж по одному, і без черги на сервері. */
const AT_ONCE = 3;

export interface BatchResult {
  added: InboxEntry[];
  /** Скільки вже були в «Чеках» або повторились у самій пачці. */
  repeated: number;
  failed: { name: string; reason: string }[];
}

export async function uploadBatch(
  files: File[],
  send: (file: File) => Promise<InboxEntry>,
  reason: (error: unknown) => string,
  onProgress: (done: number) => void,
): Promise<BatchResult> {
  const result: BatchResult = { added: [], repeated: 0, failed: [] };
  const queue = [...files];
  let done = 0;
  const worker = async () => {
    for (let file = queue.shift(); file; file = queue.shift()) {
      try {
        const entry = await send(file);
        if (entry.duplicate) result.repeated += 1;
        else result.added.push(entry);
      } catch (error) {
        result.failed.push({ name: file.name, reason: reason(error) });
      }
      done += 1;
      onProgress(done);
    }
  };
  await Promise.all(Array.from({ length: Math.min(AT_ONCE, files.length) }, worker));
  return result;
}
