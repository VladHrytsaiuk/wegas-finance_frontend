import { clearSnapshot, readSnapshot, writeSnapshot } from "../../../utils/snapshot";
import type { NewAssetDraft } from "./AssetPicker";
import type { TransactionFull } from "../Transaction/transactionFull";
import { emptyInitial, initialFromTransaction, type SheetInitial } from "./editState";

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

// Незбережені зміни наявної операції (або операції, яку роблять із чека). Панель
// легко згорнути випадково, тож правки чекають тут, поки їх не збережуть чи не
// відкинуть. Кілька останніх: операцій, які так і не дозберегли, багато не буває.

const EDITS = "operation-edits";
const EDITS_KEPT = 10;

interface SavedEdit {
  key: string;
  /** Якою операція була, коли її відкрили: змінилась відтоді — правки вже не про неї. */
  base: string;
  draft: OperationDraft;
}

/** Відбиток форми: за ним видно, чи щось змінено. */
export const fingerprint = (d: SheetInitial) =>
  JSON.stringify([
    d.kind, d.debtType, d.amount, d.categoryId, d.accountId, d.targetAccountId, d.counterpartyId, d.merchantId, d.date,
    d.time, d.note, d.items, d.discount, d.tagIds, d.assetId, d.mileage, d.isService, d.liters, d.fullTank,
  ]);

const edits = () => readSnapshot<SavedEdit[]>(EDITS) ?? [];

export function readEdit(key: string, base: string, original: SheetInitial): OperationDraft | undefined {
  const saved = edits().find((e) => e.key === key);
  return saved && saved.base === base ? { ...original, ...saved.draft, photos: [] } : undefined;
}

export function writeEdit(key: string, base: string, draft: OperationDraft | undefined) {
  const saved = edits();
  const others = saved.filter((e) => e.key !== key);
  if (!draft && others.length === saved.length) return;
  if (draft) {
    const newAsset = draft.newAsset && { ...draft.newAsset, files: [] };
    others.unshift({ key, base, draft: { ...draft, photos: [], newAsset } });
  }
  if (others.length) writeSnapshot(EDITS, others.slice(0, EDITS_KEPT));
  else clearSnapshot(EDITS);
}

/** Чи чекають в операції зміни, які не зберегли. */
export function hasUnsavedEdit(tx: TransactionFull) {
  const original = initialFromTransaction(tx);
  return !!readEdit(tx.id, fingerprint(original), original);
}
