import api from "./Axios";

// Простір «Інвестиції». Гроші й кількості сервер віддає рядками ("1012.5"):
// рахує він, а тут їх лише показують і вводять, тож копійки ніде не губляться.

/** Десяткове число рядком. */
export type Num = string;

export type InvestCurrency = "UAH" | "USD" | "EUR";
export type AssetClass = "bonds" | "stocks" | "crypto" | "cash" | "deposits" | "funds" | "metals" | "property" | "other";

export type OperationType =
  | "deposit"
  | "withdraw"
  | "buy"
  | "sell"
  | "redemption"
  | "coupon"
  | "dividend"
  | "interest"
  | "fee"
  | "tax"
  | "fx"
  | "swap"
  | "staking"
  | "transfer"
  | "split"
  | "opening"
  | "coins_in"
  | "coins_out";

export interface InvestResult {
  price: Num;
  fx: Num;
  income: Num;
  fees: Num;
  total: Num;
  all_fees: Num;
}

export interface InvestReturns {
  xirr_uah: Num | null;
  xirr_usd: Num | null;
  twr_uah: Num | null;
  twr_usd: Num | null;
  /** У валюті показу; старий сервер не віддає. */
  xirr?: Num | null;
  twr?: Num | null;
  inflation: Num | null;
  real: Num | null;
  since: string;
  days: number;
}

/** Виписка про один актив: що дав він сам і що змінив курс. */
export interface InvestAssetResult {
  instrument_id: string;
  name: string;
  class: string;
  currency: string;
  held: boolean;
  /** У валюті активу. */
  cost: Num;
  value: Num;
  proceeds: Num;
  own: InvestResult;
  own_pct: Num;
  /** Курс до валюти показу: у дні купівлі й сьогодні. */
  rate_then: Num;
  rate_now: Num;
  /** У валюті показу. */
  result: InvestResult;
}

export interface InvestPoint {
  date: string;
  value: Num;
  invested: Num;
}

export interface InvestSlice {
  key: string;
  name: string;
  value: Num;
  share: Num;
}

export type PayoutKind = "coupon" | "redemption" | "dividend" | "interest";

export interface InvestPayout {
  id: string;
  account_id: string;
  instrument_id: string;
  operation_id: string;
  kind: PayoutKind;
  date: string;
  quantity: Num;
  amount: Num;
  tax: Num;
  currency: string;
  status: "expected" | "overdue" | "forecast" | "received";
  name: string;
  account_name: string;
  amount_uah: Num;
}

export interface InvestAttention {
  key: string;
  level: "warn" | "info";
  title: string;
  text: string;
  action: string;
}

/** Число з розрахунку поради: вигляд і «око» — справа застосунку. */
export interface InvestFact {
  label: string;
  kind: "money" | "percent" | "day";
  value: string;
  currency: string;
  note: string;
}

export interface InvestAdvice {
  key: string;
  kind: string;
  group: "portfolio" | "idea";
  /** Для ідей: вид активу. */
  class: AssetClass | "";
  title: string;
  short: string;
  text: string;
  risk: string;
  fits: string;
  value: InvestFact | null;
  facts: InvestFact[];
  lines_title: string;
  lines: InvestFact[];
  action: string;
}

export interface InvestAdviceList {
  currency: InvestCurrency;
  items: InvestAdvice[];
  hidden: string[];
  empty: boolean;
}

export interface InvestFreeMoney {
  cash: Num;
  expenses: Num;
  income: Num;
  cushion_months: number;
  cushion: Num;
  cushion_held: Num;
  free: Num;
  missing: Num;
  monthly: Num;
  savings_rate: Num;
  months: number;
  accounts: { id: string; name: string; currency: string; balance: Num; uah: Num; included: boolean; reason: string }[];
}

export interface InvestOverview {
  currency: InvestCurrency;
  value: Num;
  contributed: Num;
  withdrawn: Num;
  result: InvestResult;
  returns: InvestReturns;
  series: InvestPoint[];
  classes: InvestSlice[];
  payouts: InvestPayout[];
  payouts_year: Num;
  /** Скільки минулих виплат чекає на підтвердження. */
  payouts_due: number;
  attention: InvestAttention[];
  free: InvestFreeMoney | null;
  steps: { goal: boolean; profile: boolean; account: boolean; operation: boolean };
  prices_at: number;
}

export interface InvestHolding {
  account_id: string;
  /** Порожньо — гроші на рахунку. */
  instrument_id: string;
  name: string;
  symbol: string;
  kind: string;
  class: AssetClass;
  unit: string;
  currency: string;
  quantity: Num;
  price: Num;
  price_currency: string;
  price_date: string;
  price_source: string;
  accrued: Num;
  value: Num;
  value_uah: Num;
  cost: Num;
  gain: Num;
  gain_pct: Num;
  share: Num;
  /** У валюті активу; старий сервер не віддає. */
  value_own?: Num;
  gain_own?: Num;
  maturity_date: string;
}

export type InvestAccountKind = "bank" | "broker" | "exchange" | "wallet" | "other";

export interface InvestAccountInput {
  name: string;
  kind: InvestAccountKind;
  institution: string;
  currency: string;
  lot_method: string;
  track_cash: boolean;
  is_archived: boolean;
  note: string;
}

export interface InvestConnection {
  id: string;
  account_id: string;
  source: ConnectionSource;
  hint: string;
  sync_from: string;
  expires_on: string;
  auto_commit: boolean;
  last_sync_at: number;
  last_success_at: number;
  last_error: string;
}

export interface InvestAccount extends InvestAccountInput {
  id: string;
  value: Num;
  holdings: InvestHolding[] | null;
  connection: InvestConnection | null;
  operations: number;
}

export interface InvestPortfolio {
  currency: InvestCurrency;
  value: Num;
  holdings: InvestHolding[];
  classes: InvestSlice[];
  accounts: InvestAccount[];
}

export interface InvestKind {
  code: string;
  user_id: string;
  name: string;
  class: AssetClass;
  valuation: "market" | "bond" | "deposit" | "currency" | "metal" | "manual";
  tax_group: string;
  unit: string;
}

export interface InvestCoupon {
  date: string;
  amount: Num;
  kind: "coupon" | "redemption";
}

export interface InvestInstrument {
  id: string;
  kind: string;
  name: string;
  symbol: string;
  isin: string;
  exchange: string;
  country: string;
  currency: string;
  nominal: Num;
  rate: Num;
  issue_date: string;
  maturity_date: string;
  schedule?: InvestCoupon[] | null;
  payout: string;
  price_source: string;
  price_symbol: string;
  peg: string;
  tax_group: string;
  note: string;
}

export type InvestInstrumentInput = Partial<Omit<InvestInstrument, "id" | "peg">> & { kind: string };

export interface InvestLot {
  id: string;
  account_id: string;
  opened_on: string;
  acquired_on: string;
  quantity: Num;
  left: Num;
  cost: Num;
  currency: string;
  value: Num;
  gain: Num;
  gain_pct: Num;
}

export interface InvestOperation {
  id: string;
  account_id: string;
  type: OperationType;
  date: string;
  at: number;
  instrument_id: string;
  quantity: Num;
  price: Num;
  amount: Num;
  currency: string;
  fee: Num;
  fee_currency: string;
  tax: Num;
  ratio: Num;
  to_account_id: string;
  to_instrument_id: string;
  to_quantity: Num;
  to_amount: Num;
  to_currency: string;
  fx_rate: Num;
  to_fx_rate: Num;
  acquired_on: string;
  note: string;
  source: string;
  import_id: string;
  tx_hash: string;
  finance_tx_id: string;
  title: string;
  instrument_name: string;
  unit: string;
  to_name: string;
  to_unit: string;
  account_name: string;
  to_account_name: string;
  direction: "in" | "out" | "";
  gain_uah: Num | null;
  issue: string;
  finance_note: string;
  /** Переказ створили ми, а не банк. */
  finance_own: boolean;
  finance_account: string;
  /** Чи можна прив'язати картку: гроші пішли з неї («out») чи прийшли («in»). */
  can_link: "in" | "out" | "";
}

export interface InvestInstrumentCard {
  instrument: InvestInstrument;
  kind: InvestKind;
  currency: InvestCurrency;
  holdings: InvestHolding[];
  quantity: Num;
  value: Num;
  cost: Num;
  result: InvestResult;
  xirr_uah: Num | null;
  xirr_usd: Num | null;
  xirr?: Num | null;
  asset?: InvestAssetResult;
  ytm_held: Num | null;
  ytm_market: Num | null;
  accrued: Num;
  lots: InvestLot[];
  operations: InvestOperation[];
  payouts: InvestPayout[];
  prices: { date: string; price: Num }[];
  price_currency: string;
}

export interface InvestFinanceInput {
  tx_id?: string;
  account_id?: string;
  amount?: Num;
}

export interface InvestOperationInput {
  account_id: string;
  type: OperationType;
  date: string;
  instrument_id?: string;
  instrument?: InvestInstrumentInput;
  quantity?: Num;
  price?: Num;
  amount?: Num;
  currency?: string;
  fee?: Num;
  fee_currency?: string;
  tax?: Num;
  ratio?: Num;
  to_account_id?: string;
  to_instrument_id?: string;
  to_instrument?: InvestInstrumentInput;
  to_quantity?: Num;
  to_amount?: Num;
  to_currency?: string;
  acquired_on?: string;
  note?: string;
  finance?: InvestFinanceInput;
}

export interface InvestOperationPage {
  items: InvestOperation[];
  total: number;
  years: string[];
}

export interface InvestOperationFilter {
  account?: string;
  instrument?: string;
  type?: string;
  q?: string;
  year?: string;
  problems?: "1";
  offset?: number;
  limit?: number;
}

export interface FinanceCandidate {
  id: string;
  date: number;
  /** Копійки, як у всьому обліку витрат. */
  amount: number;
  currency: string;
  note: string;
  account_id: string;
  account_name: string;
  exact: boolean;
}

export interface BondOption {
  isin: string;
  name: string;
  currency: string;
  nominal: Num;
  rate: Num;
  maturity: string;
  issued: string;
  schedule: InvestCoupon[] | null;
  accrued: Num;
  fair_price: Num;
  fair_yield: Num;
}

export interface FoundInstrument {
  id: string;
  symbol: string;
  name: string;
  exchange: string;
  country: string;
  currency: string;
  kind: string;
}

export interface InvestCalendar {
  currency: InvestCurrency;
  items: InvestPayout[];
  months: { month: string; income: Num; forecast: Num; back: Num }[];
  income: Num;
  back: Num;
  overdue: number;
}

export interface InvestAnalytics {
  currency: InvestCurrency;
  value: Num;
  contributed: Num;
  withdrawn: Num;
  result: InvestResult;
  unrealized: Num;
  realized: Num;
  returns: InvestReturns;
  series: InvestPoint[];
  allocation: Record<"class" | "currency" | "account" | "country" | "instrument", InvestSlice[]>;
  by_class: { key: AssetClass; name: string; value: Num; result: InvestResult }[];
  assets?: InvestAssetResult[];
  years: { year: string; realized: Num; income: Num; fees: Num }[];
  net_worth: { date: string; cash: Num; investments: Num }[];
  warnings: InvestAttention[];
}

export interface InvestScenario {
  key: "bad" | "normal" | "good";
  rate: Num;
  monthly: Num;
  reach: Num;
  date: string;
}

export interface InvestGoalInput {
  name: string;
  kind: "cushion" | "goal";
  target: Num;
  currency: string;
  target_date: string;
  monthly: Num;
  source: "manual" | "accounts" | "share" | "cash";
  share: Num;
  account_ids: string[];
  saved: Num;
}

export interface InvestGoal extends Omit<InvestGoalInput, "account_ids"> {
  id: string;
  account_ids: string[] | null;
  target_now: Num;
  current: Num;
  progress: Num;
  months_to: number;
  scenarios: InvestScenario[] | null;
}

export interface RiskProfile {
  code: "careful" | "balanced" | "bold";
  name: string;
  text: string;
  target: Partial<Record<AssetClass, number>>;
  returns: number[];
}

export interface InvestPlanRow {
  class: AssetClass;
  name: string;
  value: Num;
  share: Num;
  target: Num;
  drift: Num;
  buy: Num;
  share_to: Num;
}

export interface InvestPlan {
  profile: "" | RiskProfile["code"];
  answers: number[] | null;
  profiles: RiskProfile[];
  currency: InvestCurrency;
  rows: InvestPlanRow[];
  value: Num;
  fresh: Num;
  has_targets: boolean;
  needs_action: boolean;
  drift_pct: number;
}

export interface InvestTaxLine {
  operation_id: string;
  name: string;
  title: string;
  date: string;
  opened_on: string;
  quantity: Num;
  unit: string;
  amount: Num;
  currency: string;
  rate: Num;
  proceeds: Num;
  cost: Num;
  result: Num;
  withheld: Num;
}

export interface InvestTaxSection {
  rule_id: string;
  group: string;
  name: string;
  method: string;
  rate_income: Num;
  rate_military: Num;
  exempt: Num;
  exempt_base: string;
  note: string;
  source: string;
  lines: InvestTaxLine[] | null;
  proceeds: Num;
  cost: Num;
  result: Num;
  loss_before: Num;
  loss_after: Num;
  base: Num;
  income_tax: Num;
  military_tax: Num;
  withheld: Num;
  credit: Num;
  due: Num;
  exempted: boolean;
  review: boolean;
  explain: string;
}

export type TaxStatus = "draft" | "filed" | "paid";

export interface InvestTaxReport {
  year: number;
  years: { year: number; due: Num; status: TaxStatus; file_by: string; pay_by: string }[] | null;
  sections: InvestTaxSection[] | null;
  income_tax: Num;
  military_tax: Num;
  due: Num;
  declare: boolean;
  unfinished: boolean;
  file_by: string;
  pay_by: string;
  status: TaxStatus;
  filed_on: string;
  paid_on: string;
  problems: number;
  transition_choice: boolean;
  transition_used: boolean;
  due_with: Num;
  due_without: Num;
}

export interface InvestTaxRule {
  id: string;
  base_id: string;
  group: string;
  name: string;
  valid_from: string;
  valid_to: string;
  method: string;
  income_tax: Num;
  military_tax: Num;
  exempt: Num;
  exempt_base: string;
  loss_carry: boolean;
  deduct_fees: boolean;
  swap_taxed: boolean;
  acquired_until: string;
  optional: boolean;
  note: string;
  source: string;
  own: boolean;
}

export interface InvestImportItem {
  index: number;
  status: "new" | "exists" | "deleted" | "similar";
  type: OperationType;
  title: string;
  date: string;
  name: string;
  unit: string;
  new_asset: boolean;
  quantity: Num;
  amount: Num;
  currency: string;
  fee: Num;
  fee_currency: string;
  tax: Num;
  to_name: string;
  to_quantity: Num;
  to_amount: Num;
  to_currency: string;
}

export interface InvestReconcile {
  index: number;
  name: string;
  unit: string;
  cash: boolean;
  instrument_id: string;
  theirs: Num;
  ours: Num;
  diff: Num;
  ok: boolean;
}

export interface InvestImportMapping {
  header: number;
  columns: Record<string, number>;
  titles: string[] | null;
  sample: string[][] | null;
  words: { word: string; type: string }[] | null;
  currency: string;
  type: string;
  kind_hint: string;
  ready: boolean;
}

export interface InvestMappingInput {
  header: number;
  columns: Record<string, number>;
  types: Record<string, string>;
  currency: string;
  type: string;
  kind_hint: string;
}

export interface InvestImport {
  id: string;
  created_at: number;
  account_id: string;
  connection_id: string;
  source: string;
  file_name: string;
  status: "mapping" | "pending" | "committed" | "undone" | "discarded";
  added: number;
  skipped: number;
  committed_at: number;
  account_name: string;
  mapping: InvestImportMapping | null;
  items: InvestImportItem[] | null;
  balances: InvestReconcile[] | null;
  warnings: string[] | null;
  problems: { row: number; text: string }[] | null;
  new: number;
  similar: number;
  exists: number;
  deleted: number;
}

export type ConnectionSource = "ibkr" | "binance" | "whitebit" | "bybit" | "btc" | "eth" | "tron";

export interface InvestConnectionView extends InvestConnection {
  source_name: string;
  account_name: string;
  syncing: boolean;
  /** Імпорт, який чекає перегляду. */
  pending_id: string;
  balances: InvestReconcile[] | null;
  mismatched: number;
  warning: string;
}

export interface InvestConnectionInput {
  account_id: string;
  source: ConnectionSource;
  key: string;
  secret: string;
  query_id: string;
  address: string;
  sync_from: string;
  expires_on: string;
  auto_commit: boolean;
}

export interface InvestSettings {
  currency: InvestCurrency;
  lot_method: "fifo" | "lifo" | "hifo" | "avg";
  risk_profile: string;
  risk_answers: number[] | null;
  cushion_months: number;
  excluded_accounts: string[] | null;
  concentration_pct: number;
  drift_pct: number;
  quote_provider: "" | "twelvedata" | "finnhub";
  foreign_tax_credit: boolean;
  crypto_transition: "auto" | "always" | "never";
  notify_telegram: boolean;
  has_quote_key: boolean;
  telegram_linked: boolean;
}

export type InvestSettingsInput = Partial<
  Omit<InvestSettings, "has_quote_key" | "telegram_linked"> & { quote_key: string; dismiss_hint: string; show_hints: string[] }
>;

export interface InvestHistoryItem {
  id: string;
  at: number;
  entity: string;
  entity_id: string;
  action: string;
  summary: string;
}

export interface BackupCheck {
  at: number;
  size: number;
  ok: boolean;
  error: string;
  /** Коли копію разом із фото покладено поза сервером; 0 — ще ні. */
  outside_at?: number;
}

const get = async <T>(url: string, params?: object) => (await api.get<T>(url, { params })).data;
const send = async <T>(method: "post" | "put" | "delete", url: string, data?: unknown) =>
  (await api.request<T>({ method, url, data })).data;
const list = async <T>(url: string, params?: object) => (await get<T[] | null>(url, params)) ?? [];

// --- екрани ---
export const getOverviewApi = (currency: InvestCurrency) => get<InvestOverview>("/invest/overview", { currency });
export const getPortfolioApi = (currency: InvestCurrency) => get<InvestPortfolio>("/invest/portfolio", { currency });
export const getAnalyticsApi = (currency: InvestCurrency) => get<InvestAnalytics>("/invest/analytics", { currency });
export const getCalendarApi = (currency: InvestCurrency) => get<InvestCalendar>("/invest/calendar", { currency });
export const getFreeMoneyApi = () => get<InvestFreeMoney>("/invest/free-money");

// --- активи ---
export const getKindsApi = () => list<InvestKind>("/invest/kinds");
export const createKindApi = (data: Pick<InvestKind, "name" | "class" | "valuation" | "tax_group" | "unit">) =>
  send<InvestKind>("post", "/invest/kinds", data);
export const getBondsApi = () => list<BondOption>("/invest/bonds");
export const searchInstrumentsApi = (kind: string, q: string) => list<FoundInstrument>("/invest/search", { kind, q });
export const getInstrumentsApi = () => list<InvestInstrument>("/invest/instruments");
export const getInstrumentApi = (id: string, currency: InvestCurrency) =>
  get<InvestInstrumentCard>(`/invest/instruments/${id}`, { currency });
export const updateInstrumentApi = (id: string, data: InvestInstrumentInput) =>
  send<InvestInstrument>("put", `/invest/instruments/${id}`, data);
export const setPriceApi = (id: string, data: { date: string; price: Num; currency: string }) =>
  send<void>("post", `/invest/instruments/${id}/price`, data);
export const refreshPricesApi = () =>
  send<{ updated: number; missing: string[] | null; errors: string[] | null }>("post", "/invest/prices/refresh");

// --- рахунки ---
export const saveInvestAccountApi = (id: string | undefined, data: InvestAccountInput) =>
  send<InvestAccount>(id ? "put" : "post", id ? `/invest/accounts/${id}` : "/invest/accounts", data);
export const deleteInvestAccountApi = (id: string) => send<void>("delete", `/invest/accounts/${id}`);

// --- операції ---
export const getInvestOperationsApi = (filter: InvestOperationFilter) => get<InvestOperationPage>("/invest/operations", filter);
export const getInvestOperationApi = (id: string) => get<InvestOperation>(`/invest/operations/${id}`);
export const saveInvestOperationApi = (id: string | undefined, data: InvestOperationInput) =>
  send<InvestOperation>(id ? "put" : "post", id ? `/invest/operations/${id}` : "/invest/operations", data);
export const deleteInvestOperationApi = (id: string) => send<void>("delete", `/invest/operations/${id}`);
export const linkInvestOperationApi = (id: string, data: InvestFinanceInput) =>
  send<InvestOperation>("post", `/invest/operations/${id}/link`, data);
export const getFinanceCandidatesApi = (params: { direction: "in" | "out"; date: string; currency: string; amount: Num }) =>
  list<FinanceCandidate>("/invest/finance-candidates", params);
export const confirmPayoutApi = (id: string, data: { date: string; amount: Num; finance?: InvestFinanceInput }) =>
  send<InvestOperation>("post", `/invest/payouts/${id}/confirm`, data);

// --- цілі й план ---
export const getInvestGoalsApi = () => list<InvestGoal>("/invest/goals");
export const saveInvestGoalApi = (id: string | undefined, data: InvestGoalInput) =>
  send<InvestGoal>(id ? "put" : "post", id ? `/invest/goals/${id}` : "/invest/goals", data);
export const deleteInvestGoalApi = (id: string) => send<void>("delete", `/invest/goals/${id}`);
export const getPlanApi = (currency: InvestCurrency, fresh: Num) => get<InvestPlan>("/invest/plan", { currency, fresh: fresh || undefined });
export const getInvestAdviceApi = (currency: InvestCurrency) => get<InvestAdviceList>("/invest/advice", { currency });
export const saveTargetsApi = (rows: { class: string; share: Num }[]) => send<void>("put", "/invest/targets", { rows });
export const saveRiskApi = (answers: number[], use_targets: boolean) =>
  send<{ profile: RiskProfile["code"] }>("put", "/invest/risk", { answers, use_targets });

// --- податки ---
export const getTaxApi = (year: number) => get<InvestTaxReport>(`/invest/tax/${year}`);
export const exportTaxApi = async (year: number) =>
  (await api.get<Blob>(`/invest/tax/${year}/export`, { responseType: "blob" })).data;
export const setTaxStatusApi = (year: number, status: TaxStatus, date = "") =>
  send<void>("put", `/invest/tax/${year}/status`, { status, date });
export const getTaxRulesApi = () => list<InvestTaxRule>("/invest/tax-rules");
export const saveTaxRuleApi = (id: string | undefined, data: Omit<InvestTaxRule, "id" | "own" | "base_id">) =>
  send<void>(id ? "put" : "post", id ? `/invest/tax-rules/${id}` : "/invest/tax-rules", data);
export const resetTaxRuleApi = (id: string) => send<void>("delete", `/invest/tax-rules/${id}`);

// --- імпорт і підключення ---
/** Операція в інвестиціях, до якої належить переказ із картки. */
export const getTransactionLinkApi = (id: string) => get<{ operation_id: string; title: string } | null>(`/invest/transactions/${id}`);
export const getImportsApi = () => list<InvestImport>("/invest/imports");
export const getImportApi = (id: string) => get<InvestImport>(`/invest/imports/${id}`);
export const uploadImportApi = async (file: File, accountId: string, kind: string) => {
  const data = new FormData();
  data.append("file", file);
  data.append("account_id", accountId);
  if (kind) data.append("kind", kind);
  return (await api.post<InvestImport>("/invest/imports", data, { headers: { "Content-Type": "multipart/form-data" } })).data;
};
export const mapImportApi = (id: string, data: InvestMappingInput) => send<InvestImport>("put", `/invest/imports/${id}/mapping`, data);
export const commitImportApi = (id: string, indexes: number[] | null) =>
  send<InvestImport>("post", `/invest/imports/${id}/commit`, { indexes });
export const undoImportApi = (id: string) => send<void>("post", `/invest/imports/${id}/undo`);
export const discardImportApi = (id: string) => send<void>("delete", `/invest/imports/${id}`);
export const alignApi = (from: "imports" | "connections", id: string, data: { index: number; amount: Num; currency: string }) =>
  send<void>("post", `/invest/${from}/${id}/align`, data);
export const getConnectionsApi = () => list<InvestConnectionView>("/invest/connections");
export const saveConnectionApi = (id: string | undefined, data: InvestConnectionInput) =>
  send<InvestConnectionView>(id ? "put" : "post", id ? `/invest/connections/${id}` : "/invest/connections", data);
export const deleteConnectionApi = (id: string) => send<void>("delete", `/invest/connections/${id}`);
export const syncConnectionApi = (id: string) => send<void>("post", `/invest/connections/${id}/sync`);

// --- налаштування ---
export const getInvestSettingsApi = () => get<InvestSettings>("/invest/settings");
export const saveInvestSettingsApi = (data: InvestSettingsInput) => send<InvestSettings>("put", "/invest/settings", data);
export const getInvestHistoryApi = (limit = 100) => list<InvestHistoryItem>("/invest/history", { limit });
export const getInvestBackupApi = () => get<{ last: BackupCheck | null; last_good: BackupCheck | null; count: number; outside?: BackupCheck | null; outside_failed?: boolean }>("/invest/backup");
