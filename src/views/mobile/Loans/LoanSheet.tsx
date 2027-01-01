import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import styled from "styled-components";

import { useSettings } from "../../../context/SettingsContext";
import { useUserRole } from "../../../hooks/useUserRole";
import { decimalInput, moneyInput, parseDecimal, parseMinor } from "../../../mobile/decimal";
import { numberField } from "../../../mobile/numberField";
import { Footnote, RowInput, Switch } from "../../../mobile/ui/Field";
import { Amount, Group, Row, Section } from "../../../mobile/ui/Group";
import { AccountValue, CategoryValue, CounterpartyValue } from "../../../mobile/ui/PickedValue";
import { Segmented } from "../../../mobile/ui/Segmented";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { getAccountsApi } from "../../../services/apiAccounts";
import { getCategoriesApi } from "../../../services/apiCategories";
import { createCounterpartyApi, getCounterpartiesApi } from "../../../services/apiCounterparties";
import { previewLoanApi, saveLoanApi, type Loan, type LoanInput, type LoanKind } from "../../../services/apiLoans";
import { getUsersApi } from "../../../services/apiUsers";
import type { Category } from "../../../types";
import { formatMoney } from "../../../utils/helpers";
import { CounterpartyPicker } from "../AddSheet/CounterpartyPicker";
import { AccountPicker, CategoryPicker } from "../AddSheet/Pickers";
import { dayText, loanError, useLoanRefresh } from "./loans";

// Кредит чи розстрочка: умови з договору. Платіж і переплату показуємо, поки людина пише.

const ErrorText = styled.p`
  margin: 0;
  font-size: 14px;
  color: var(--m-danger);
`;

const KINDS: { value: LoanKind; label: string }[] = [
  { value: "loan", label: "Кредит" },
  { value: "installment", label: "Розстрочка" },
];
const METHODS: { value: LoanInput["method"]; label: string }[] = [
  { value: "annuity", label: "Однакові" },
  { value: "equal", label: "Щоразу менші" },
];
const NO_USAGE = new Map<string, number>();

interface Props {
  loan?: Loan;
  onClose: () => void;
  onSaved?: (loan: Loan) => void;
}

export function LoanSheet({ loan, onClose, onSaved }: Props) {
  const queryClient = useQueryClient();
  const refresh = useLoanRefresh();
  const { language } = useSettings();
  const { user, role } = useUserRole();
  const [kind, setKind] = useState<LoanKind>(loan?.kind ?? "loan");
  const [name, setName] = useState(loan?.name ?? "");
  const [principal, setPrincipal] = useState(loan ? moneyInput(loan.principal) : "");
  const [rate, setRate] = useState(loan?.rate ? decimalInput(loan.rate) : "");
  const [feeRate, setFeeRate] = useState(loan?.fee_rate ? decimalInput(loan.fee_rate) : "");
  const [upfront, setUpfront] = useState(loan?.upfront_fee ? moneyInput(loan.upfront_fee) : "");
  const [months, setMonths] = useState(loan ? String(loan.months) : "");
  const [method, setMethod] = useState<LoanInput["method"]>(loan?.method ?? "annuity");
  const [firstDate, setFirstDate] = useState(loan?.first_date ?? "");
  const [accountId, setAccountId] = useState(loan?.account_id ?? "");
  const [chosenCategory, setCategoryId] = useState(loan?.category_id ?? "");
  const [lenderId, setLenderId] = useState(loan?.counterparty_id ?? "");
  const [family, setFamily] = useState(loan?.family ?? true);
  const [auto, setAuto] = useState(loan?.auto ?? false);
  const [picker, setPicker] = useState<"category" | "lender" | "account" | null>(null);
  const [tried, setTried] = useState(false);

  const { data: allAccounts = [] } = useQuery({ queryKey: ["accounts"], queryFn: getAccountsApi });
  const { data: allCategories = [] } = useQuery({ queryKey: ["categories"], queryFn: getCategoriesApi });
  const { data: counterparties = [] } = useQuery({ queryKey: ["counterparties"], queryFn: getCounterpartiesApi });
  const { data: users = [] } = useQuery({ queryKey: ["users"], queryFn: getUsersApi });
  const accounts = allAccounts.filter((a) => !a.is_group && !a.is_archived && !a.closed);
  const account = accounts.find((a) => a.id === accountId);
  const categories = (allCategories as Category[]).filter((c) => c.type === "expense");
  // У каталозі вже є категорія для кредитів: її лишається змінити, якщо треба інша.
  const categoryId = chosenCategory || (categories.find((c) => /кредит/i.test(c.name))?.id ?? "");
  const lenders = counterparties.filter((c) => !c.is_group && !c.is_archived);
  const code = account?.currency ?? loan?.currency ?? "UAH";

  const number = (text: string) => (text.trim() ? parseDecimal(text) : 0);
  const input: LoanInput = {
    name: name.trim(),
    kind,
    principal: parseMinor(principal),
    rate: kind === "loan" ? number(rate) : 0,
    fee_rate: number(feeRate),
    upfront_fee: parseMinor(upfront),
    method: kind === "loan" ? method : "annuity",
    months: Number(months) || 0,
    first_date: firstDate,
    account_id: accountId,
    category_id: categoryId,
    counterparty_id: lenderId,
    family: role !== "child" && family,
    auto: auto && !account?.is_synced,
  };
  const termsReady = input.principal > 0 && input.months > 0 && !!firstDate && Number.isFinite(input.rate) && Number.isFinite(input.fee_rate);
  const terms = JSON.stringify([input.principal, input.rate, input.fee_rate, input.upfront_fee, input.method, input.months, firstDate]);
  // Рахуємо, коли людина перестала писати.
  const [asked, setAsked] = useState(terms);
  useEffect(() => {
    const timer = setTimeout(() => setAsked(terms), 350);
    return () => clearTimeout(timer);
  }, [terms]);
  const { data: plan } = useQuery({
    queryKey: ["loans", "preview", asked],
    queryFn: () => previewLoanApi(input),
    enabled: termsReady && asked === terms,
    placeholderData: (before) => before,
    retry: false,
  });

  const problem = !input.name
    ? "Вкажіть назву"
    : input.principal <= 0
      ? "Вкажіть суму"
      : !input.months
        ? "Вкажіть кількість платежів"
        : !firstDate
          ? "Вкажіть дату першого платежу"
          : !termsReady
            ? "Перевірте відсотки"
            : !account
              ? "Оберіть рахунок"
              : !categoryId
                ? "Оберіть категорію"
                : "";

  const save = useMutation({
    mutationFn: () => saveLoanApi(input, loan?.id),
    onSuccess: async (saved) => {
      await refresh();
      toast.success(loan ? "Кредит змінено" : "Кредит додано");
      onClose();
      onSaved?.(saved);
    },
    onError: (error) => toast.error(loanError(error, "Не вдалося зберегти кредит")),
  });
  const createLender = useMutation({
    mutationFn: createCounterpartyApi,
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: ["counterparties"] });
      setLenderId(created.id);
      setPicker(null);
    },
    onError: () => toast.error("Не вдалося додати контрагента"),
  });

  const submit = () => {
    setTried(true);
    if (!problem) save.mutate();
    else if (!input.name) document.getElementById("loan-name")?.focus();
    else if (input.principal <= 0) document.getElementById("loan-principal")?.focus();
    else if (!input.months) document.getElementById("loan-months")?.focus();
    else if (!firstDate) document.getElementById("loan-date")?.focus();
    else if (termsReady) setPicker(account ? "category" : "account");
  };
  const money = (minor: number) => formatMoney(minor, code, language);
  const field = (id: string, label: string, value: string, onChange: (v: string) => void, placeholder = "0", whole = false) => (
    <Row
      title={label}
      trailing={
        <RowInput id={id} type="text" autoComplete="off" inputMode={whole ? "numeric" : "decimal"} aria-label={label} placeholder={placeholder} {...numberField(value, onChange, whole ? "whole" : "decimal")} />
      }
    />
  );

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={loan ? "Змінити кредит" : "Новий кредит"}
      footer={
        <PrimaryButton type="button" disabled={save.isPending} onClick={submit}>
          {save.isPending ? "Збереження…" : "Зберегти"}
        </PrimaryButton>
      }
    >
      <Segmented label="Вид" value={kind} onChange={setKind} options={KINDS} />
      <Section>
        <Group>
          <Row
            title="Назва"
            trailing={
              <RowInput id="loan-name" type="text" autoComplete="off" aria-label="Назва кредиту" placeholder={kind === "loan" ? "Напр. Авто" : "Напр. Телефон"} value={name} onChange={(e) => setName(e.target.value)} />
            }
          />
          {field("loan-principal", `Сума, ${code}`, principal, setPrincipal)}
          {field("loan-months", "Скільки платежів", months, setMonths, "12", true)}
          <Row title="Перший платіж" trailing={<RowInput id="loan-date" type="date" aria-label="Перший платіж" value={firstDate} onChange={(e) => setFirstDate(e.target.value)} />} />
        </Group>
        <Footnote>Якщо кредит уже йде, вкажіть умови з договору: платежі до сьогодні вважатимемо сплаченими.</Footnote>
      </Section>

      <Section caption="Відсотки й комісії">
        <Group>
          {kind === "loan" && field("loan-rate", "Ставка, % на рік", rate, setRate)}
          {field("loan-fee", "Комісія, % на місяць", feeRate, setFeeRate)}
          {field("loan-upfront", `Разова комісія, ${code}`, upfront, setUpfront)}
        </Group>
        <Footnote>Місячну комісію банк бере від початкової суми.</Footnote>
      </Section>
      {kind === "loan" && (
        <Section caption="Платежі">
          <Segmented label="Платежі" value={method} onChange={setMethod} options={METHODS} />
        </Section>
      )}

      {termsReady && plan && (
        <Section caption="Вийде">
          <Group>
            <Row title={input.method === "equal" ? "Перший платіж" : "Щомісяця"} trailing={<Amount>{money(plan.rows?.[0]?.payment ?? 0)}</Amount>} />
            <Row title="Переплата" trailing={<Amount>{money(plan.cost)}</Amount>} />
            <Row title="Останній платіж" trailing={<Amount $tone="muted">{dayText(plan.end_date)}</Amount>} />
          </Group>
        </Section>
      )}

      <Section caption="Як платите">
        <Group>
          <Row onClick={() => setPicker("account")} title="Рахунок" trailing={<AccountValue account={account} empty="Обрати" />} chevron />
          <Row onClick={() => setPicker("category")} title="Категорія" trailing={<CategoryValue categories={categories} id={categoryId} empty="Обрати" />} chevron />
          <Row onClick={() => setPicker("lender")} title="Кому" trailing={<CounterpartyValue cp={lenders.find((l) => l.id === lenderId)} />} chevron />
          {!account?.is_synced && <Row title="Записувати самому" trailing={<Switch label="Записувати самому" checked={auto} onChange={setAuto} />} />}
          {role !== "child" && users.length > 1 && (
            <Row title="Для всієї сімʼї" subtitle="Побачать усі дорослі" trailing={<Switch label="Для всієї сімʼї" checked={family} onChange={setFamily} />} />
          )}
        </Group>
        <Footnote>
          {account?.is_synced
            ? "Операції цього рахунку завантажує банк: платіж зарахуємо, щойно він прийде."
            : auto
              ? "Операція зʼявиться сама в день платежу."
              : "Нагадаємо за 3 дні, а записати можна одним дотиком у «Платежах»."}
        </Footnote>
      </Section>
      {tried && problem && <ErrorText role="alert">{problem}</ErrorText>}

      <CategoryPicker open={picker === "category"} onOpenChange={(open) => !open && setPicker(null)} categories={categories} value={categoryId} onSelect={setCategoryId} />
      <CounterpartyPicker
        open={picker === "lender"}
        onOpenChange={(open) => !open && setPicker(null)}
        title="Кому"
        counterparties={lenders}
        usage={NO_USAGE}
        typeOrder={["other", "shop", "person"]}
        value={lenderId}
        onSelect={setLenderId}
        onClear={() => setLenderId("")}
        onCreate={(data) => createLender.mutate(data)}
        isCreating={createLender.isPending}
      />
      <AccountPicker
        open={picker === "account"}
        onOpenChange={(open) => !open && setPicker(null)}
        title="Рахунок"
        accounts={accounts}
        users={users}
        currentUserId={user?.id}
        value={accountId}
        onSelect={setAccountId}
        language={language}
      />
    </Sheet>
  );
}
