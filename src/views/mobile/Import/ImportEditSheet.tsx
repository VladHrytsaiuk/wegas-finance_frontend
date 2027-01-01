import { moneyInput, parseMinor } from "../../../mobile/decimal";
import { useState } from "react";
import { format } from "date-fns";

import { useQuery } from "@tanstack/react-query";

import { useSettings } from "../../../context/SettingsContext";
import { useExchangeRates } from "../../../hooks/useExchangeRates";
import { useUserRole } from "../../../hooks/useUserRole";
import type { Account } from "../../../services/apiAccounts";
import { getUsersApi } from "../../../services/apiUsers";
import type { Category, Counterparty } from "../../../types";
import type { ExtendedTransaction } from "../../../components/import/ImportTypes";
import { Footnote, RowInput, Switch } from "../../../mobile/ui/Field";
import { CounterpartyTile } from "../../../mobile/counterpartyTile";
import { Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { Segmented } from "../../../mobile/ui/Segmented";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { AccountValue, CategoryValue, CounterpartyValue } from "../../../mobile/ui/PickedValue";
import { AccountPicker, CategoryPicker } from "../AddSheet/Pickers";
import { CounterpartyPicker, type CounterpartyType, type NewCounterparty } from "../AddSheet/CounterpartyPicker";
import { numberField } from "../../../mobile/numberField";

// Рядок виписки: тип, сума, контрагент, категорія, опис; для дубліката — порівняння з базою.

const TYPES = [
  { value: "expense", label: "Витрата" },
  { value: "income", label: "Дохід" },
  { value: "transfer", label: "Переказ" },
];

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transaction: ExtendedTransaction;
  categories: Category[];
  counterparties: Counterparty[];
  /** Рахунки для другої половини переказу. */
  accounts: Account[];
  currency: string;
  onSave: (updated: Partial<ExtendedTransaction>) => void;
  onCreateCounterparty: (data: NewCounterparty) => Promise<Counterparty | undefined>;
  money: (minor: number) => string;
}

export function ImportEditSheet({ open, onOpenChange, transaction, categories, counterparties, accounts, currency, onSave, onCreateCounterparty, money }: Props) {
  const [type, setType] = useState<string>(transaction.type);
  const [amount, setAmount] = useState(moneyInput(Math.abs(transaction.amount)));
  const [desc, setDesc] = useState(transaction.description ?? "");
  const [cpId, setCpId] = useState(transaction.counterparty_id ?? "");
  const [cpName, setCpName] = useState(transaction.counterparty_name ?? "");
  const [adding, setAdding] = useState(!!transaction.new_counterparty);
  const [newCp, setNewCp] = useState(
    transaction.new_counterparty ?? {
      name: transaction.counterparty_name ?? "",
      type: (transaction.mcc === "4829" || /переказ|(^|\s)від\s/i.test(transaction.description ?? "") ? "person" : "shop") as CounterpartyType,
    },
  );
  const [catId, setCatId] = useState(transaction.category_id ?? "");
  const [picker, setPicker] = useState<null | "category" | "counterparty" | "account">(null);
  const incoming = transaction.type === "transfer" ? transaction.transfer_direction === "in" : transaction.type === "income";
  const [targetId, setTargetId] = useState(transaction.target_account_id ?? "");
  const [targetAmount, setTargetAmount] = useState(transaction.target_amount ? moneyInput(transaction.target_amount) : "");
  const { convert } = useExchangeRates();
  const { language } = useSettings();
  const { user, role } = useUserRole();
  const { data: users = [] } = useQuery({ queryKey: ["users"], queryFn: getUsersApi });
  const target = accounts.find((a) => a.id === targetId);
  const paired = !!transaction.pair_transaction_id && targetId === transaction.target_account_id;
  const exchange = !!target && target.currency !== currency;
  // Округлення на скарбничку: рахунок для нього вибирають раз на всю виписку.
  const savings = transaction.type === "transfer" && !transaction.target_account_id;
  const chooseTarget = (id: string) => {
    const next = accounts.find((a) => a.id === id);
    setTargetId(id);
    const suggested = next && next.currency !== currency ? convert(parseMinor(amount), currency, next.currency) : undefined;
    setTargetAmount(id === transaction.target_account_id && transaction.target_amount ? moneyInput(transaction.target_amount) : suggested ? moneyInput(Math.round(suggested)) : "");
  };
  const [creating, setCreating] = useState(false);

  const existing = transaction.existing_transaction;
  const cp = counterparties.find((c) => c.id === cpId);
  const unlisted = !cpId && !!cpName;
  const guessed = cpId ? undefined : counterparties.find((c) => c.id === transaction.counterparty_guess);
  const willAdd = unlisted && adding && type !== "transfer";
  const valid = parseMinor(amount) > 0 && (!willAdd || !!newCp.name.trim()) && (type !== "transfer" || savings || (!!target && (!exchange || parseMinor(targetAmount) > 0)));

  const save = () => {
    const cents = parseMinor(amount);
    onSave({
      type: type as ExtendedTransaction["type"],
      amount: cents * (type === "expense" ? -1 : 1),
      description: desc,
      counterparty_id: type === "transfer" ? "" : cpId,
      counterparty_name: type === "transfer" ? "" : cp?.name ?? cpName,
      new_counterparty: willAdd ? { ...newCp, name: newCp.name.trim() } : undefined,
      category_id: type === "transfer" ? "" : catId,
      category_unsure: false,
      ...(type === "transfer"
        ? {
            transfer_direction: incoming ? "in" : "out",
            target_account_id: targetId || undefined,
            target_amount: exchange ? parseMinor(targetAmount) : undefined,
            pair_transaction_id: paired ? transaction.pair_transaction_id : undefined,
          }
        : { target_account_id: undefined, target_amount: undefined, pair_transaction_id: undefined }),
    });
  };

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Рядок виписки"
      footer={
        <PrimaryButton type="button" disabled={!valid} onClick={save}>
          Зберегти
        </PrimaryButton>
      }
    >
      <Segmented label="Тип операції" options={TYPES} value={type} onChange={setType} />

      <Section>
        <Group>
          <Row
            title="Сума"
            trailing={<RowInput aria-label="Сума" inputMode="decimal" {...numberField(amount, setAmount)} />}
          />
          <Row title="Опис" trailing={<RowInput aria-label="Опис" value={desc} onChange={(e) => setDesc(e.target.value)} />} />
          <Row title="Дата" trailing={<Meta>{format(new Date(transaction.date), "dd.MM.yyyy HH:mm")}</Meta>} />
        </Group>
      </Section>

      {type === "transfer" && (
        <Section>
          <Group>
            <Row onClick={() => setPicker("account")} title={incoming ? "З рахунку" : "На рахунок"} trailing={<AccountValue account={target} empty={savings ? "Скарбничка" : "Оберіть"} />} chevron />
            {exchange && !paired && (
              <Row
                title={`Сума в ${target.currency}`}
                trailing={<RowInput aria-label="Сума на другому рахунку" inputMode="decimal" {...numberField(targetAmount, setTargetAmount)} />}
              />
            )}
          </Group>
          <Footnote>
            {paired
              ? `На «${target?.name}» ця операція вже є${transaction.pair_date ? ` (${format(new Date(transaction.pair_date), "dd.MM HH:mm")})` : ""}. Імпорт обʼєднає їх в один переказ.`
              : "Рахунки, які синхронізуються з банком, тут не показані: їхню половину переказу надсилає сам банк."}
          </Footnote>
        </Section>
      )}

      {type !== "transfer" && (
        <Section>
          <Group>
            <Row
              onClick={() => setPicker("counterparty")}
              title="Контрагент"
              subtitle={unlisted ? (adding ? "буде додано" : "немає у списку") : undefined}
              trailing={<CounterpartyValue cp={cp} empty={cpName || "Не вказано"} />}
              chevron
            />
            {guessed && (
              <Row onClick={() => setCpId(guessed.id)} leading={<CounterpartyTile cp={guessed} />} title={`Це «${guessed.name}»?`} subtitle="Схоже за назвою в банку" trailing={<span style={{ color: "var(--m-accent)", fontWeight: 600 }}>Так</span>} />
            )}
            {unlisted && role !== "child" && (
              <Row title="Додати в контрагенти" trailing={<Switch label="Додати в контрагенти" checked={adding} onChange={() => setAdding(!adding)} />} />
            )}
            <Row
              onClick={() => setPicker("category")}
              title="Категорія"
              trailing={<CategoryValue categories={categories} id={catId} empty="Без категорії" />}
              chevron
            />
          </Group>
          {transaction.predicted_category && !catId && <Footnote>Прогноз банку не збігся з жодною вашою категорією.</Footnote>}
        </Section>
      )}

      {willAdd && (
        <Section caption="Новий контрагент">
          <Segmented
            label="Тип контрагента"
            value={newCp.type}
            onChange={(kind) => setNewCp({ ...newCp, type: kind })}
            options={[
              { value: "shop", label: "Магазин" },
              { value: "person", label: "Людина" },
              { value: "other", label: "Інше" },
            ]}
          />
          <Group>
            <Row title="Назва" trailing={<RowInput aria-label="Назва нового контрагента" value={newCp.name} onChange={(e) => setNewCp({ ...newCp, name: e.target.value })} />} />
          </Group>
          <Footnote>
            {newCp.name.trim().toLowerCase() === cpName.trim().toLowerCase()
              ? "Додамо під час імпорту, один раз для всіх рядків із цією назвою."
              : `Додамо під час імпорту, один раз для всіх рядків «${cpName}». Наступна виписка впізнає контрагента, лише якщо назва збігається з банківською.`}
          </Footnote>
        </Section>
      )}

      {existing && (
        <Section caption={transaction.is_duplicate ? "Точний дублікат · вже в базі" : "Схожа операція в базі"}>
          <Group>
            <Row title="Дата" trailing={<Meta>{format(new Date(existing.date), "dd.MM.yyyy HH:mm")}</Meta>} />
            <Row title="Сума" trailing={<Meta>{money(Math.abs(existing.amount))}</Meta>} />
            {existing.counterparty?.name && <Row title="Контрагент" trailing={<Meta>{existing.counterparty.name}</Meta>} />}
            {existing.category?.name && <Row title="Категорія" trailing={<Meta>{existing.category.name}</Meta>} />}
            {existing.note && <Row title="Нотатка" subtitle={existing.note} wrapSubtitle />}
          </Group>
          {transaction.match_reason && <Footnote>{transaction.match_reason}</Footnote>}
        </Section>
      )}

      <AccountPicker
        open={picker === "account"}
        onOpenChange={(o) => !o && setPicker(null)}
        title={incoming ? "З рахунку" : "На рахунок"}
        accounts={accounts.filter((a) => !a.is_group && (a.id === transaction.target_account_id || (!a.is_archived && !a.is_synced && !a.closed)))}
        users={users}
        currentUserId={user?.id}
        value={targetId}
        onSelect={(id) => {
          chooseTarget(id);
          setPicker(null);
        }}
        language={language}
      />
      <CategoryPicker
        open={picker === "category"}
        onOpenChange={(o) => !o && setPicker(null)}
        categories={categories.filter((c) => c.type === (type === "income" ? "income" : "expense"))}
        value={catId}
        onSelect={setCatId}
        noneLabel="Без категорії"
      />
      <CounterpartyPicker
        open={picker === "counterparty"}
        onOpenChange={(o) => !o && setPicker(null)}
        title="Контрагент"
        counterparties={counterparties.filter((c) => !c.is_archived)}
        usage={new Map()}
        guess={transaction.counterparty_guess}
        typeOrder={type === "income" ? ["other", "person", "shop"] : ["shop", "other", "person"]}
        value={cpId}
        onSelect={(id) => {
          setCpId(id);
          setPicker(null);
        }}
        onCreate={async (data) => {
          setCreating(true);
          const created = await onCreateCounterparty(data);
          setCreating(false);
          if (created) {
            setCpId(created.id);
            setPicker(null);
          }
        }}
        isCreating={creating}
        onClear={() => {
          setCpId("");
          // Збіг зі списком прибрали навмисно: за назвою сервер привʼязав би його знову
          if (transaction.counterparty_id) setCpName("");
          setPicker(null);
        }}
      />
    </Sheet>
  );
}
