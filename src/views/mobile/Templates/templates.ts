import { format } from "date-fns";
import { uk } from "date-fns/locale";

import type { OperationTemplate, TemplateInput, TemplateRepeat } from "../../../services/apiTemplates";
import { minorToInput } from "../AddSheet/items";
import { emptyInitial, type SheetInitial } from "../AddSheet/editState";
import type { TransactionFull } from "../Transaction/transactionFull";

// Шаблони без розмітки: повтор, нова операція з шаблону і навпаки.

export const TEMPLATE_REPEATS: { value: TemplateRepeat; label: string }[] = [
  { value: "", label: "Ніколи" },
  { value: "week", label: "Щотижня" },
  { value: "month", label: "Щомісяця" },
  { value: "quarter", label: "Щокварталу" },
  { value: "year", label: "Щороку" },
];

export const templateRepeatLabel = (repeat: string) => TEMPLATE_REPEATS.find((r) => r.value === repeat)?.label ?? "Ніколи";

/** Скільки разів на місяць, щоб скласти разом щотижневі й щорічні платежі. */
const PER_MONTH: Record<TemplateRepeat, number> = { "": 0, week: 52 / 12, month: 1, quarter: 1 / 3, year: 1 / 12 };
export const monthlyAmount = (t: OperationTemplate) => (t.type === "expense" ? t.amount * PER_MONTH[t.repeat] : 0);

/** «28 січня», а не цього року — «28 січня 2028». */
export const nextDateText = (day: string) => {
  const date = new Date(`${day}T12:00:00`);
  return format(date, date.getFullYear() === new Date().getFullYear() ? "d\u00a0MMMM" : "d\u00a0MMMM yyyy", { locale: uk });
};

/** Нова операція сьогоднішнім днем із даними шаблону. */
export function initialFromTemplate(t: OperationTemplate): SheetInitial {
  const isDebt = !["expense", "income", "transfer"].includes(t.type);
  return {
    ...emptyInitial(),
    kind: isDebt ? "debt" : (t.type as SheetInitial["kind"]),
    ...(isDebt && { debtType: t.type as SheetInitial["debtType"], counterpartyId: t.counterparty_id }),
    amount: t.amount > 0 ? minorToInput(t.amount) : "",
    accountId: t.account_id,
    targetAccountId: t.target_account_id,
    categoryId: t.category_id,
    merchantId: isDebt ? "" : t.counterparty_id,
    note: t.note,
    tagIds: t.tag_ids ?? [],
    assetId: t.asset_id,
    templateId: t.id,
  };
}

export const emptyTemplate = (): TemplateInput => ({
  title: "",
  type: "expense",
  account_id: "",
  target_account_id: "",
  category_id: "",
  counterparty_id: "",
  asset_id: "",
  amount: 0,
  note: "",
  tag_ids: [],
  repeat: "",
  next_date: "",
  lead_days: 0,
  auto: false,
  family: false,
});

/** Заготовка шаблону з наявної операції; переказ — з погляду того, звідки пішли гроші. */
export function templateFromTransaction(tx: TransactionFull, title: string): TemplateInput {
  const type = (tx.type || "").toLowerCase();
  const isTransfer = type.startsWith("transfer");
  const partner = tx.related_transaction?.account_id ?? "";
  const [from, to] = type === "transfer_in" ? [partner, tx.account_id] : [tx.account_id, partner];
  return {
    ...emptyTemplate(),
    title,
    type: isTransfer ? "transfer" : type,
    account_id: isTransfer ? from : tx.account_id,
    target_account_id: isTransfer ? to : "",
    category_id: isTransfer ? "" : tx.category_id || "",
    counterparty_id: isTransfer ? "" : tx.counterparty_id || "",
    amount: Math.abs((type === "transfer_in" ? tx.related_transaction?.amount : tx.amount) ?? tx.amount),
    note: tx.note || "",
    asset_id: tx.asset_id || "",
    tag_ids: (tx.tags ?? []).map((t) => t.id),
  };
}
