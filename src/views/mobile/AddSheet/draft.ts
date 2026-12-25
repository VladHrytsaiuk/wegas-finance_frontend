import { clearSnapshot, readSnapshot, writeSnapshot } from "../../../utils/snapshot";
import type { NewAssetDraft } from "./AssetPicker";
import { emptyInitial, type SheetInitial } from "./editState";

// Незавершена нова операція. Живе на цьому пристрої, поки її не збережуть або
// не приберуть: переживає «Скасувати», закриття й перезапуск застосунку.

const NAME = "operation-draft";

export interface OperationDraft extends SheetInitial {
  targetAmount: string;
  newAsset: NewAssetDraft | null;
  /** Самі файли є лише до перезапуску: у сховище пристрою вони не влазять. */
  photos: File[];
  /** Скільки фото було, щоб після перезапуску чесно сказати, що їх треба додати знову. */
  photoCount: number;
  /** Застосунок закрили під час збереження: операція могла вже записатися. */
  sending?: boolean;
}

/** Чи є що берегти: вибрана дорогою категорія чи рахунок ще не чернетка. */
export const isWorthKeeping = (d: OperationDraft) =>
  !!(d.amount.trim() || d.targetAmount.trim() || d.note.trim() || d.items.length || d.photoCount || d.newAsset);

export function readDraft(): OperationDraft | undefined {
  const saved = readSnapshot<OperationDraft>(NAME);
  if (!saved) return undefined;
  return { ...emptyInitial(), ...saved, photos: [] };
}

export function writeDraft(draft: OperationDraft | undefined) {
  if (!draft) return clearSnapshot(NAME);
  writeSnapshot(NAME, {
    ...draft,
    photos: [],
    newAsset: draft.newAsset && { ...draft.newAsset, files: [] },
  });
}
