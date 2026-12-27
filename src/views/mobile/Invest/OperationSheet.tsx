import { useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { HiCheck } from "react-icons/hi2";
import toast from "react-hot-toast";
import styled from "styled-components";

import { saveInvestOperationApi, type InvestAccount, type InvestOperation, type InvestOperationInput } from "../../../services/apiInvest";
import { Chip, WrapRow } from "../../../mobile/ui/Chips";
import { Footnote, RowInput, TextAction } from "../../../mobile/ui/Field";
import { Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { NamedAccountValue } from "../../../mobile/ui/PickedValue";
import { ActivityIndicator } from "../../../mobile/ui/Loader";
import { Segmented } from "../../../mobile/ui/Segmented";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { AccountSheet } from "./AccountSheet";
import { AssetPicker, choiceOf, type AssetChoice } from "./AssetPicker";
import { CardPicker, useCardCandidates } from "./CardPicker";
import { toInput, toNum } from "./decimal";
import { CurrencyPick, DateRow, FormError, NumberRow } from "./fields";
import { exact, quantity as quantityText, today } from "./format";
import {
  MAIN,
  REST,
  SPEC,
  candidateChoice,
  cardAmount,
  cardDirection,
  emptyForm,
  formOf,
  inputOf,
  isMoneyAsset,
  kindOf,
  missing,
  priceOf,
  totalOf,
  usesAsset,
  type FinanceChoice,
  type FormKind,
  type OperationForm,
} from "./operationForm";
import { InvestAccountTile, InvestAccountValue } from "./parts";
import { showError, useInstruments, useKinds, usePortfolio, useRefreshInvest } from "./useInvest";
import { balanceText } from "../../../utils/privacy";

// Нова інвестиційна операція. Одна форма на все: угорі — що сталося, нижче лише
// ті поля, які для цього потрібні. Усе, що можна вгадати, уже заповнене.

const LAST_ACCOUNT = "invest-account";

const Bottom = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Є файл від банку чи біржі — вводити руками не треба. */
  onUpload?: () => void;
  operation?: InvestOperation;
  /** З чого почати: «докупити», «отримано», «продати». */
  start?: Partial<OperationForm>;
}

type Picker = null | "kind" | "account" | "toAccount" | "newAccount" | "asset" | "toAsset" | "card";

const needsCash = (kind: FormKind) => kind === "deposit" || kind === "withdraw" || kind === "fx";

export function OperationSheet({ open, onOpenChange, onUpload, operation, start }: Props) {
  const refresh = useRefreshInvest();
  const { data: kinds = [] } = useKinds();
  const { data: instruments, isError: failed } = useInstruments();
  const { data: portfolio, isError } = usePortfolio();
  const [edited, setEdited] = useState<OperationForm | null>(null);
  const [picker, setPicker] = useState<Picker>(null);
  const [more, setMore] = useState(false);
  const [tried, setTried] = useState(false);

  const accounts = useMemo(() => (portfolio?.accounts ?? []).filter((a) => !a.is_archived || a.id === operation?.account_id), [portfolio, operation]);
  const known = useMemo(() => new Map((instruments ?? []).map((x) => [x.id, choiceOf(x)])), [instruments]);
  const account = (id: string) => accounts.find((a) => a.id === id);
  const heldOn = (id: string) => account(id)?.holdings?.filter((h) => h.instrument_id && Number(h.quantity) > 0) ?? [];
  const heldChoices = (id: string) => heldOn(id).flatMap((h) => known.get(h.instrument_id) ?? []);

  /** У чому платять за цей актив: акції — у своїй валюті, монети — у валюті рахунку. */
  const usualCurrency = (form: OperationForm) => {
    const own = account(form.accountId)?.currency ?? "UAH";
    if (!form.asset || !usesAsset(form)) return own;
    const kind = kindOf(kinds, form.asset.kind);
    if (kind?.valuation === "currency") return own === form.asset.symbol ? "UAH" : own;
    if (kind?.class === "crypto") return own;
    return form.asset.currency || own;
  };

  /** Те, що випливає з вибору: рахунок, єдиний актив на ньому, валюта. */
  const settle = (form: OperationForm): OperationForm => {
    const spec = SPEC[form.kind];
    const suits = accounts.filter((a) => !needsCash(form.kind) || a.track_cash);
    const accountId = suits.some((a) => a.id === form.accountId) ? form.accountId : (suits[0]?.id ?? "");
    let asset = spec.asset ? form.asset : null;
    if (spec.asset === "held" && !operation) {
      const held = heldChoices(accountId);
      // Виплата приходить і після продажу, тож для неї годиться будь-який свій актив.
      const fits = held.some((x) => x.id === asset?.id) || (["payout", "tax"].includes(form.kind) && asset?.id);
      if (!fits) asset = held.length === 1 && !spec.assetOptional ? held[0] : null;
    }
    if (spec.asset === "coins" && asset && kindOf(kinds, asset.kind)?.class !== "crypto" && asset.kind !== "stablecoin") asset = null;
    const next = { ...form, accountId, asset };
    const currency = usualCurrency(next);
    return { ...next, currency, toCurrency: form.toCurrency || (currency === "USD" ? "UAH" : "USD") };
  };

  const ready = !!instruments && !!portfolio && kinds.length > 0;
  const initial = useMemo(() => {
    if (!ready) return null;
    if (operation) return formOf(operation, (id) => known.get(id) ?? null);
    const last = localStorage.getItem(LAST_ACCOUNT) ?? "";
    const form = settle({ ...emptyForm(start?.kind), accountId: last, ...start });
    return start?.currency ? { ...form, currency: start.currency } : form;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- решта випливає з даних портфеля
  }, [ready, portfolio, known, operation]);
  const f = edited ?? initial ?? emptyForm();
  const set = (change: Partial<OperationForm>) => setEdited({ ...f, ...change });
  const settled = (change: Partial<OperationForm>) => setEdited(settle({ ...f, ...change }));

  const spec = SPEC[f.kind];
  const here = account(f.accountId);
  const kind = kindOf(kinds, f.asset?.kind);
  const withAsset = usesAsset(f);
  const isMoney = withAsset && isMoneyAsset(kind);
  const unit = kind?.valuation === "currency" || kind?.class === "crypto" ? f.asset?.symbol : kind?.unit;
  const toUnit = f.toAsset?.symbol;
  const holding = heldOn(f.accountId).find((h) => h.instrument_id === f.asset?.id);
  const spends = ["sell", "redemption", "swap", "transfer", "coins_out"].includes(f.kind);
  const held = !operation && spends && f.asset ? (holding?.quantity ?? "0") : null;
  const cash = here?.track_cash ? here.holdings?.find((h) => !h.instrument_id && h.currency === f.currency)?.quantity : undefined;
  const showCash = !operation && ["buy", "withdraw", "fx", "fee"].includes(f.kind) && !!cash && Number(cash) > 0;

  // --- картка: звідки пішли чи куди прийшли гроші ---
  const direction = cardDirection(f.kind, here);
  const move = { direction: direction || ("out" as const), date: f.date, currency: f.currency, amount: cardAmount(f), earning: f.kind === "payout" };
  const { data: candidates } = useCardCandidates(move, !!direction && !operation && ready && f.date <= today());
  const matches = (candidates ?? []).filter((c) => c.exact);
  const suggestion = !operation && !f.financeTouched && matches.length === 1 ? candidateChoice(matches[0]) : null;
  const finance: FinanceChoice | null = direction ? (f.finance ?? suggestion) : null;
  const linkedBefore = operation?.finance_tx_id && !f.financeTouched ? operation.finance_account || "Прив'язано" : "";

  const complete = { ...f, finance };
  const problem = missing(complete, kind, held, direction);
  const save = useMutation({
    mutationFn: (data: InvestOperationInput) => saveInvestOperationApi(operation?.id, data),
    onSuccess: async (saved) => {
      localStorage.setItem(LAST_ACCOUNT, f.accountId);
      await refresh(!!direction || !!operation?.finance_tx_id);
      if (saved.issue) toast(saved.issue, { duration: 7000 });
      else toast.success(operation ? "Операцію змінено" : "Операцію додано");
      onOpenChange(false);
    },
    onError: showError("Не вдалося зберегти операцію"),
  });
  const submit = () => {
    setTried(true);
    if (!problem) save.mutate(inputOf(complete, kind, direction, !!operation));
  };

  const pickAsset = (asset: AssetChoice) => {
    const single = kindOf(kinds, asset.kind)?.valuation === "manual" && !f.quantity;
    settled({ asset, moneyOnly: false, price: "", ...(single && { quantity: "1" }) });
  };

  const isDeposit = start?.asset?.kind === "deposit";
  const started = start?.kind && ((isDeposit && { buy: "Поповнити депозит", redemption: "Закрити депозит" }[start.kind as string]) || SPEC[start.kind].label);
  const title = operation ? "Змінити операцію" : started || "Нова операція";
  if (!ready) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange} title={title}>
        {isError || failed ? <Footnote style={{ margin: 0 }}>Не вдалося завантажити рахунки. Перевірте з'єднання та повторіть.</Footnote> : <ActivityIndicator />}
      </Sheet>
    );
  }

  const chosenRest = REST.includes(f.kind);
  const total = totalOf(f);
  const noCashAccount = needsCash(f.kind) && !here;
  const assetTitle = { sell: "Що продали", redemption: isMoney ? "Депозит" : "Що погасили", swap: "Що віддали", transfer: "Що переказали", payout: "За що" }[f.kind as string] ?? "Актив";
  const amountTitle = f.kind === "opening" && f.moneyOnly ? "Сума" : isMoney && f.kind === "buy" ? "Сума вкладу" : spec.amount;
  const showAmount = !!spec.amount && !(f.kind === "transfer" && withAsset);
  const priced = withAsset && !isMoney && !!spec.quantity && showAmount && f.kind !== "redemption" && f.kind !== "coins_in";
  const foreignTax = f.kind === "payout" && (withAsset ? kind?.class === "stocks" || kind?.class === "funds" || kind?.class === "deposits" : true);
  const accountRow = (a: InvestAccount | undefined, label: string, target: Picker) => (
    <Row onClick={() => setPicker(target)} title={label} trailing={<InvestAccountValue account={a} />} chevron />
  );

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      onIncomplete={() => setTried(true)}
      footer={
        <Bottom>
          {tried && problem && <FormError role="alert">{problem}</FormError>}
          <PrimaryButton type="button" disabled={save.isPending} onClick={submit}>
            {operation ? "Зберегти" : "Додати"}
          </PrimaryButton>
        </Bottom>
      }
    >
      {!operation && !start?.kind && (
        <WrapRow role="group" aria-label="Що сталося">
          {MAIN.map((k) => (
            <Chip key={k} $active={f.kind === k} aria-pressed={f.kind === k} onClick={() => settled({ kind: k, moneyOnly: false })}>
              {SPEC[k].label}
            </Chip>
          ))}
          <Chip $active={chosenRest} aria-pressed={chosenRest} onClick={() => setPicker("kind")}>
            {chosenRest ? spec.label : "Інше…"}
          </Chip>
        </WrapRow>
      )}

      {(f.kind === "transfer" || (f.kind === "opening" && here?.track_cash)) && !operation && (
        <Segmented
          label="Гроші чи актив"
          value={f.moneyOnly ? "money" : "asset"}
          onChange={(value) => settled({ moneyOnly: value === "money", quantity: "", amount: "", price: "" })}
          options={[
            { value: "asset", label: "Актив" },
            { value: "money", label: "Гроші" },
          ]}
        />
      )}

      <Section>
        <Group>
          {accountRow(here, f.kind === "transfer" ? "Звідки" : "Рахунок", accounts.length ? "account" : "newAccount")}
          {f.kind === "transfer" && accountRow(account(f.toAccountId), "Куди", "toAccount")}
          {withAsset && (
            <Row onClick={() => setPicker("asset")} title={assetTitle} trailing={<Meta>{f.asset?.name ?? (spec.assetOptional && f.kind !== "transfer" ? "Не вказано" : "Оберіть")}</Meta>} chevron />
          )}
          {f.kind === "payout" && f.moneyOnly && <Row onClick={() => setPicker("asset")} title={assetTitle} trailing={<Meta>Відсотки на залишок</Meta>} chevron />}
          {withAsset && spec.quantity && !isMoney && (
            <NumberRow
              title={spec.quantity}
              unit={unit}
              value={f.quantity}
              onChange={(quantity) => set({ quantity })}
              hint={held !== null && Number(held) > 0 ? `Є ${quantityText(held, unit)}` : undefined}
              after={
                held !== null && Number(held) > 0 && toNum(f.quantity) !== held ? (
                  <TextAction onClick={() => set({ quantity: toInput(held) })}>Усе</TextAction>
                ) : unit ? (
                  <Meta>{unit}</Meta>
                ) : undefined
              }
            />
          )}
          {f.kind === "transfer" && withAsset && (
            <NumberRow title="Дійшло" unit={unit} placeholder={f.quantity || "0"} hint="Якщо мережа взяла комісію" value={f.toQuantity} onChange={(toQuantity) => set({ toQuantity })} />
          )}
          {f.kind === "split" && <NumberRow title="У скільки разів більше" placeholder="Напр. 4" value={f.ratio} onChange={(ratio) => set({ ratio })} />}
          {priced && (
            <NumberRow
              title={kind?.valuation === "currency" ? "Курс" : unit ? `Ціна за 1 ${unit}` : "Ціна"}
              value={f.price || toInput(priceOf(f))}
              onChange={(price) => set({ price, amount: price ? "" : f.amount })}
              unit={f.currency}
            />
          )}
          {showAmount && (
            <NumberRow
              title={amountTitle!}
              value={f.amount || toInput(total)}
              onChange={(amount) => set({ amount, price: "" })}
              hint={showCash ? `На рахунку ${balanceText(exact(cash, f.currency))}` : undefined}
              after={<CurrencyPick label="Валюта суми" value={f.currency} onChange={(currency) => set({ currency })} />}
            />
          )}
          {f.kind === "swap" && (
            <>
              <Row onClick={() => setPicker("toAsset")} title="На що обміняли" trailing={<Meta>{f.toAsset?.name ?? "Оберіть"}</Meta>} chevron />
              <NumberRow title="Отримали" unit={toUnit} value={f.toQuantity} onChange={(toQuantity) => set({ toQuantity })} />
            </>
          )}
          {f.kind === "fx" && (
            <NumberRow
              title="Отримали"
              value={f.toAmount}
              onChange={(toAmount) => set({ toAmount })}
              after={<CurrencyPick label="Валюта, яку отримали" value={f.toCurrency} onChange={(toCurrency) => set({ toCurrency })} />}
            />
          )}
          <DateRow title={spec.dateLabel ?? "Дата"} max={today()} value={f.date} onChange={(date) => set({ date })} />
        </Group>
        {noCashAccount && (
          <Footnote>
            {spec.label} потрібне там, де гроші спершу лежать на рахунку: у брокера чи на біржі. Коли купуєте в Дії чи банку прямо з картки, одразу додавайте купівлю.
          </Footnote>
        )}
        {f.kind === "opening" && withAsset && <Footnote>Не пам'ятаєте точно — впишіть приблизно: від цієї суми рахуємо, скільки ви заробили.</Footnote>}
      </Section>

      {direction && (
        <Section>
          <Group>
            <Row
              onClick={() => setPicker("card")}
              title={direction === "out" ? "Звідки гроші" : "Куди прийшли"}
              trailing={<NamedAccountValue id={finance?.account_id} name={finance?.label || linkedBefore} empty="Не вказано" />}
              chevron
            />
            {finance?.account_id && finance.currency !== f.currency && (
              <NumberRow
                title={direction === "out" ? "Списалося" : "Зарахувалося"}
                unit={finance.currency}
                value={toInput(finance.amount)}
                onChange={(amount) => set({ finance: { ...finance, amount: toNum(amount) }, financeTouched: true })}
              />
            )}
          </Group>
          <Footnote>
            {!move.amount
              ? "Коли введете суму, знайдемо відповідну операцію на ваших картках."
              : move.earning
                ? finance
                  ? "У бюджеті це дохід."
                  : "Вкажіть рахунок, щоб виплата була серед доходів у бюджеті."
              : finance
                ? `У бюджеті це буде переказ, а не ${direction === "out" ? "витрата" : "дохід"}.`
                : `Вкажіть рахунок, щоб у бюджеті ці гроші не вважалися ${direction === "out" ? "витратою" : "доходом"}.`}
          </Footnote>
        </Section>
      )}

      <Group>
        <Row onClick={() => setMore(!more)} title={spec.fee ? "Комісія й нотатка" : foreignTax ? "Податок і нотатка" : "Нотатка"} expanded={more || !!f.fee || !!f.tax || !!f.note} />
        {(more || f.fee) && spec.fee && (
          <NumberRow
            title="Комісія"
            value={f.fee}
            onChange={(fee) => set({ fee })}
            after={<CurrencyPick label="Валюта комісії" value={f.feeCurrency || f.currency} onChange={(feeCurrency) => set({ feeCurrency })} />}
          />
        )}
        {(more || f.tax) && foreignTax && <NumberRow title="Утримали податку" hint="До того, як гроші прийшли" unit={f.currency} value={f.tax} onChange={(tax) => set({ tax })} />}
        {(more || f.note) && (
          <Row title={<RowInput $align="left" aria-label="Нотатка" placeholder="Нотатка" value={f.note} onChange={(e) => set({ note: e.target.value })} />} />
        )}
      </Group>

      {onUpload && !operation && !start && (
        <Section>
          <Group>
            <Row
              onClick={() => {
                onOpenChange(false);
                onUpload();
              }}
              title="Завантажити файл"
              subtitle="Звіт брокера, виписка з біржі чи банку"
              chevron
            />
          </Group>
        </Section>
      )}

      <Sheet nested open={picker === "kind"} onOpenChange={(next) => !next && setPicker(null)} title="Що сталося?">
        <Group>
          {REST.map((k) => (
            <Row
              key={k}
              onClick={() => {
                settled({ kind: k, moneyOnly: k === "transfer" });
                setPicker(null);
              }}
              title={SPEC[k].label}
              subtitle={SPEC[k].hint}
              wrapSubtitle
              trailing={f.kind === k ? <HiCheck size={20} color="var(--m-accent)" aria-label="Обрано" /> : undefined}
            />
          ))}
        </Group>
      </Sheet>
      <Sheet nested open={picker === "account" || picker === "toAccount"} onOpenChange={(next) => !next && setPicker(null)} title={picker === "toAccount" ? "Куди" : "Рахунок"}>
        <Group>
          {accounts
            .filter((a) => (picker === "toAccount" ? a.id !== f.accountId : !needsCash(f.kind) || a.track_cash))
            .map((a) => (
              <Row
                key={a.id}
                onClick={() => {
                  if (picker === "toAccount") set({ toAccountId: a.id });
                  else settled({ accountId: a.id, toAccountId: f.toAccountId === a.id ? "" : f.toAccountId });
                  setPicker(null);
                }}
                leading={<InvestAccountTile account={a} size={30} />}
                title={a.name}
                trailing={a.id === (picker === "toAccount" ? f.toAccountId : f.accountId) ? <HiCheck size={20} color="var(--m-accent)" aria-label="Обрано" /> : undefined}
              />
            ))}
          <Row onClick={() => setPicker("newAccount")} title="Новий рахунок…" chevron />
        </Group>
      </Sheet>
      {picker === "newAccount" && <AccountSheet nested open onOpenChange={(next) => !next && setPicker(null)} onSaved={(a) => setEdited({ ...f, accountId: a.id, currency: f.asset ? f.currency : a.currency })} />}
      <AssetPicker
        open={picker === "asset"}
        onOpenChange={(next) => !next && setPicker(null)}
        title={assetTitle}
        value={f.asset}
        onPick={pickAsset}
        only={spec.asset === "held" ? (["payout", "tax"].includes(f.kind) ? [...known.values()] : heldChoices(f.accountId)) : undefined}
        coins={spec.asset === "coins"}
        none={
          f.kind === "payout"
            ? { title: "Відсотки на залишок рахунку", onPick: () => settled({ asset: null, moneyOnly: true }) }
            : f.kind === "tax"
              ? { title: "Без активу", onPick: () => settled({ asset: null }) }
              : undefined
        }
      />
      <AssetPicker open={picker === "toAsset"} onOpenChange={(next) => !next && setPicker(null)} title="На що обміняли" value={f.toAsset} onPick={(toAsset) => set({ toAsset })} coins />
      {direction && <CardPicker open={picker === "card"} onOpenChange={(next) => !next && setPicker(null)} move={move} value={finance} onPick={(choice) => set({ finance: choice, financeTouched: true })} />}
    </Sheet>
  );
}
