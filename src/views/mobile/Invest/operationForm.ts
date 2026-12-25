import type {
  FinanceCandidate,
  InvestAccount,
  InvestFinanceInput,
  InvestKind,
  InvestOperation,
  InvestOperationInput,
  OperationType,
} from "../../../services/apiInvest";
import { add, compare, divide, isPositive, multiply, subtract, toInput, toNum } from "./decimal";
import { today } from "./format";
import type { AssetChoice } from "./AssetPicker";

// Правила форми операції без розмітки: які поля потрібні, що чого бракує і що
// піде на сервер. Для людини купон, дивіденд і відсотки — це одне: «Виплата».

export type FormKind = Exclude<OperationType, "coupon" | "dividend" | "interest"> | "payout";

interface Spec {
  label: string;
  hint: string;
  /** any — будь-який актив, held — лише той, що є на рахунку, coins — монети. */
  asset?: "any" | "held" | "coins";
  assetOptional?: boolean;
  quantity?: string;
  amount?: string;
  amountOptional?: boolean;
  fee?: boolean;
  dateLabel?: string;
}

export const SPEC: Record<FormKind, Spec> = {
  buy: { label: "Купівля", hint: "Облігації, акції, монети, депозит, валюта", asset: "any", quantity: "Кількість", amount: "Усього заплатили", fee: true },
  sell: { label: "Продаж", hint: "Продали все або частину", asset: "held", quantity: "Кількість", amount: "Усього отримали", fee: true },
  payout: { label: "Виплата", hint: "Купон, дивіденди чи відсотки", asset: "held", amount: "Отримали" },
  deposit: { label: "Поповнення", hint: "Переказали гроші брокеру чи на біржу", amount: "Сума" },
  withdraw: { label: "Виведення", hint: "Забрали гроші від брокера чи з біржі", amount: "Сума" },
  redemption: { label: "Погашення", hint: "Облігацію погашено або депозит закінчився", asset: "held", quantity: "Кількість", amount: "Повернули" },
  opening: { label: "Вже маю", hint: "Актив, куплений ще до того, як ви почали облік", asset: "any", quantity: "Кількість", amount: "Скільки заплатили", dateLabel: "Коли купили" },
  swap: { label: "Обмін монет", hint: "Одну криптовалюту на іншу", asset: "coins", quantity: "Віддали", fee: true },
  fx: { label: "Обмін валюти", hint: "На рахунку брокера чи біржі", amount: "Віддали", fee: true },
  transfer: { label: "Переказ між своїми", hint: "З одного інвестиційного рахунку на інший", asset: "held", assetOptional: true, quantity: "Відправили", amount: "Сума", fee: true },
  staking: { label: "Винагорода монетами", hint: "Стейкінг, кешбек, бонус", asset: "coins", quantity: "Отримали" },
  coins_in: { label: "Надійшли монети", hint: "З чужого гаманця чи як оплата", asset: "coins", quantity: "Отримали", amount: "Скільки це коштувало", amountOptional: true },
  coins_out: { label: "Відправили монети", hint: "Комусь або за покупку", asset: "coins", quantity: "Відправили" },
  fee: { label: "Комісія", hint: "Плата за обслуговування, зберігання", amount: "Сума" },
  tax: { label: "Податок", hint: "Утримав брокер окремою сумою", asset: "held", assetOptional: true, amount: "Сума" },
  split: { label: "Спліт", hint: "Акцій стало більше, а кожна подешевшала", asset: "held" },
};

/** Найчастіше — на видноті, решта в «Інше». */
export const MAIN: FormKind[] = ["buy", "sell", "payout", "deposit", "withdraw"];
export const REST: FormKind[] = ["opening", "redemption", "swap", "fx", "transfer", "staking", "coins_in", "coins_out", "fee", "tax", "split"];

export interface FinanceChoice extends InvestFinanceInput {
  label: string;
  /** Валюта рахунку: якщо інша, треба спитати суму в ній. */
  currency: string;
}

export interface OperationForm {
  kind: FormKind;
  accountId: string;
  toAccountId: string;
  asset: AssetChoice | null;
  toAsset: AssetChoice | null;
  /** Лише гроші, без активу: переказ, залишок на рахунку, відсотки. */
  moneyOnly: boolean;
  date: string;
  quantity: string;
  price: string;
  amount: string;
  currency: string;
  fee: string;
  feeCurrency: string;
  tax: string;
  ratio: string;
  toQuantity: string;
  toAmount: string;
  toCurrency: string;
  note: string;
  finance: FinanceChoice | null;
  financeTouched: boolean;
}

export const emptyForm = (kind: FormKind = "buy"): OperationForm => ({
  kind,
  accountId: "",
  toAccountId: "",
  asset: null,
  toAsset: null,
  moneyOnly: kind === "transfer",
  date: today(),
  quantity: "",
  price: "",
  amount: "",
  currency: "",
  fee: "",
  feeCurrency: "",
  tax: "",
  ratio: "",
  toQuantity: "",
  toAmount: "",
  toCurrency: "",
  note: "",
  finance: null,
  financeTouched: false,
});

const PAYOUTS: OperationType[] = ["coupon", "dividend", "interest"];

/** Записана операція → форма для правки. */
export function formOf(op: InvestOperation, choice: (id: string) => AssetChoice | null): OperationForm {
  const payout = PAYOUTS.includes(op.type);
  return {
    ...emptyForm(payout ? "payout" : (op.type as FormKind)),
    accountId: op.account_id,
    toAccountId: op.to_account_id,
    asset: op.instrument_id ? choice(op.instrument_id) : null,
    toAsset: op.to_instrument_id ? choice(op.to_instrument_id) : null,
    moneyOnly: !op.instrument_id,
    date: op.type === "opening" ? op.acquired_on || op.date : op.date,
    quantity: toInput(op.quantity),
    amount: toInput(payout ? subtract(op.amount, op.tax) : op.amount),
    currency: op.currency,
    fee: toInput(op.fee),
    feeCurrency: op.fee_currency,
    tax: toInput(op.tax),
    ratio: toInput(op.ratio),
    toQuantity: toInput(op.to_quantity),
    toAmount: toInput(op.to_amount),
    toCurrency: op.to_currency,
    note: op.note,
  };
}

export const kindOf = (kinds: InvestKind[], code?: string) => kinds.find((k) => k.code === code);

/** Депозит — це гроші: кількість і сума в нього те саме число. */
export const isMoneyAsset = (kind?: InvestKind) => kind?.valuation === "deposit";

export function operationType(f: OperationForm, kind?: InvestKind): OperationType {
  if (f.kind !== "payout") return f.kind;
  if (f.moneyOnly) return "interest";
  if (kind?.class === "bonds") return "coupon";
  if (kind?.class === "stocks" || kind?.class === "funds") return "dividend";
  return "interest";
}

/** Чи рухаються гроші карткою: пішли з неї, прийшли на неї чи залишились на рахунку. */
export function cardDirection(kind: FormKind, account?: Pick<InvestAccount, "track_cash">): "in" | "out" | "" {
  if (kind === "deposit") return "out";
  if (kind === "withdraw") return "in";
  if (!account || account.track_cash) return "";
  if (kind === "buy" || kind === "fee" || kind === "tax") return "out";
  if (kind === "sell" || kind === "redemption" || kind === "payout") return "in";
  return "";
}

/** Сума без комісії: введена або порахована з кількості й ціни. */
export function totalOf(f: OperationForm): string {
  const amount = toNum(f.amount);
  if (amount) return amount;
  const quantity = toNum(f.quantity);
  // Облігацію гасять за номіналом: ціну питати не треба.
  const price = f.kind === "redemption" ? (isPositive(f.asset?.nominal ?? "") ? f.asset!.nominal! : "") : toNum(f.price);
  return quantity && price ? multiply(quantity, price) : "";
}

export function priceOf(f: OperationForm): string {
  const price = toNum(f.price);
  if (price) return price;
  const quantity = toNum(f.quantity);
  const amount = toNum(f.amount);
  return amount && isPositive(quantity) ? divide(amount, quantity, 4) : "";
}

/** Чи йдеться про актив, а не лише про гроші. */
export const usesAsset = (f: OperationForm) => !!SPEC[f.kind].asset && !(f.moneyOnly && ["transfer", "opening", "payout"].includes(f.kind));

/** Скільки справді пройшло карткою. */
export function cardAmount(f: OperationForm): string {
  const total = totalOf(f);
  const fee = !f.feeCurrency || f.feeCurrency === f.currency ? toNum(f.fee) : "";
  if (!total || !fee) return total;
  if (f.kind === "buy") return add(total, fee);
  if (f.kind === "sell" || f.kind === "redemption") return subtract(total, fee);
  return total;
}

export const candidateChoice = (c: FinanceCandidate): FinanceChoice => ({ tx_id: c.id, label: c.account_name, currency: c.currency });

/** Чого бракує, щоб зберегти; порожньо — усе гаразд. */
export function missing(f: OperationForm, kind: InvestKind | undefined, held: string | null, direction: "in" | "out" | ""): string {
  const spec = SPEC[f.kind];
  const needsAsset = usesAsset(f);
  if (!f.accountId) return "Оберіть рахунок";
  if (needsAsset && !f.asset && (!spec.assetOptional || f.kind === "transfer")) return "Оберіть актив";
  if (needsAsset && spec.quantity && !isMoneyAsset(kind) && !isPositive(toNum(f.quantity))) return "Вкажіть кількість";
  if ((f.kind === "sell" || f.kind === "redemption") && held !== null && compare(toNum(f.quantity) || toNum(f.amount), held) > 0 && !isMoneyAsset(kind))
    return `На рахунку лише ${toInput(held) || "0"}`;
  if (f.kind === "transfer" && !f.toAccountId) return "Оберіть, куди переказали";
  if (f.kind === "swap" && !f.toAsset) return "Оберіть, на що обміняли";
  if (f.kind === "swap" && !isPositive(toNum(f.toQuantity))) return "Вкажіть, скільки отримали";
  if (f.kind === "split" && !isPositive(toNum(f.ratio))) return "Вкажіть, у скільки разів стало більше";
  const needsAmount = spec.amount && !spec.amountOptional && !(f.kind === "transfer" && !f.moneyOnly);
  if (needsAmount && !isPositive(totalOf(f))) return "Вкажіть суму";
  if (f.kind === "fx" && !isPositive(toNum(f.toAmount))) return "Вкажіть, скільки отримали";
  if (f.kind === "fx" && f.toCurrency === f.currency) return "Оберіть дві різні валюти";
  if (!f.date) return "Вкажіть дату";
  if (f.date > today()) return "Дата ще не настала";
  if (direction && f.finance?.account_id && f.finance.currency !== f.currency && !isPositive(f.finance.amount ?? "")) return `Вкажіть суму в ${f.finance.currency}`;
  return "";
}

const asset = (choice: AssetChoice | null, id: "instrument_id" | "to_instrument_id", input: "instrument" | "to_instrument") =>
  !choice ? {} : choice.id ? { [id]: choice.id } : { [input]: choice.input };

/** Форма → запит. Порожні поля не надсилаємо: сервер порахує їх сам. */
export function inputOf(f: OperationForm, kind: InvestKind | undefined, direction: "in" | "out" | "", editing: boolean): InvestOperationInput {
  const spec = SPEC[f.kind];
  const withAsset = usesAsset(f);
  const amount = spec.amount && !(f.kind === "transfer" && withAsset) ? totalOf(f) : "";
  const tax = f.kind === "payout" ? toNum(f.tax) : "";
  const fee = spec.fee ? toNum(f.fee) : "";
  const quantity = !withAsset || !spec.quantity ? "" : isMoneyAsset(kind) ? toNum(f.quantity) || amount : toNum(f.quantity);
  const number = (value: string) => value || undefined;
  return {
    account_id: f.accountId,
    type: operationType(f, kind),
    date: f.date,
    ...(withAsset && asset(f.asset, "instrument_id", "instrument")),
    quantity: number(quantity),
    // Для виплат сервер чекає суму до податку, а людина бачить, що прийшло на рахунок.
    amount: number(tax ? add(amount, tax) : amount),
    price: number(!toNum(f.amount) && spec.quantity ? toNum(f.price) : ""),
    currency: f.currency || undefined,
    fee: number(fee),
    fee_currency: fee ? f.feeCurrency || f.currency : undefined,
    tax: number(tax),
    ...(f.kind === "split" && { ratio: toNum(f.ratio) }),
    ...(f.kind === "opening" && { acquired_on: f.date }),
    ...(f.kind === "transfer" && { to_account_id: f.toAccountId, to_quantity: number(withAsset ? toNum(f.toQuantity) : ""), to_amount: number(withAsset ? "" : toNum(f.toAmount)) }),
    ...(f.kind === "swap" && { ...asset(f.toAsset, "to_instrument_id", "to_instrument"), to_quantity: toNum(f.toQuantity) }),
    ...(f.kind === "fx" && { to_amount: toNum(f.toAmount), to_currency: f.toCurrency }),
    note: f.note.trim() || undefined,
    // Під час правки не чіпаємо зв'язок із карткою, доки його не змінили.
    finance:
      direction && f.finance
        ? { tx_id: f.finance.tx_id, account_id: f.finance.account_id, amount: number(f.finance.amount ?? "") }
        : editing && f.financeTouched
          ? {}
          : undefined,
  };
}
