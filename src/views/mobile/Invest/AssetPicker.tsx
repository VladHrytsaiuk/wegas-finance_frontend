import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { HiCheck } from "react-icons/hi2";

import {
  createKindApi,
  getBondsApi,
  searchInstrumentsApi,
  type AssetClass,
  type BondOption,
  type InvestInstrument,
  type InvestInstrumentInput,
  type InvestKind,
} from "../../../services/apiInvest";
import { useDebounce } from "../../../hooks/useDebounce";
import { useIsMobile } from "../../../hooks/useIsMobile";
import { Chip, WrapRow } from "../../../mobile/ui/Chips";
import { Footnote, RowInput, Switch } from "../../../mobile/ui/Field";
import { Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { ActivityIndicator } from "../../../mobile/ui/Loader";
import { SearchField } from "../../../mobile/ui/SearchField";
import { Segmented } from "../../../mobile/ui/Segmented";
import { PrimaryButton, Sheet, SheetTextButton } from "../../../mobile/ui/Sheet";
import { toNum } from "./decimal";
import { countryName, currencyName, dayText, percent, today } from "./format";
import { CurrencyPick, DateRow, FieldRow, NumberRow, PickRow } from "./fields";
import { ClassTile } from "./parts";
import { showError, useInstruments, useKinds } from "./useInvest";

// Вибір активу для операції. Спершу свої активи, далі новий: облігація зі списку
// НБУ, монета чи акція з пошуку, решта — коротка форма. Вводити ISIN, графік
// купонів чи біржу руками не доводиться.

/** Обраний актив: наявний (id) або новий, який створиться разом з операцією. */
export interface AssetChoice {
  id?: string;
  input?: InvestInstrumentInput;
  name: string;
  symbol: string;
  kind: string;
  currency: string;
  nominal?: string;
}

// eslint-disable-next-line react-refresh/only-export-components
export const choiceOf = (x: Pick<InvestInstrument, "id" | "name" | "symbol" | "kind" | "currency"> & { nominal?: string }): AssetChoice => ({
  id: x.id,
  name: x.name,
  symbol: x.symbol,
  kind: x.kind,
  currency: x.currency,
  nominal: x.nominal,
});

const fresh = (input: InvestInstrumentInput): AssetChoice => ({
  input,
  name: input.name || input.symbol || input.isin || "",
  symbol: input.symbol ?? "",
  kind: input.kind,
  currency: input.currency ?? "UAH",
  nominal: input.nominal,
});

const COINS = ["crypto", "stablecoin"];

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  value?: AssetChoice | null;
  onPick: (choice: AssetChoice) => void;
  /** Лише з цих: для продажу — те, що справді є на рахунку. */
  only?: AssetChoice[];
  /** Лише монети: для обміну й стейкінгу. */
  coins?: boolean;
  /** Рядок «без активу»: відсотки на залишок, загальний податок. */
  none?: { title: string; onPick: () => void };
}

type Step = { name: "list" } | { name: "kind"; kind: InvestKind } | { name: "own" };

export function AssetPicker({ open, onOpenChange, title = "Актив", value, onPick, only, coins, none }: Props) {
  const [step, setStep] = useState<Step>({ name: "list" });
  const [query, setQuery] = useState("");
  const { data: kinds = [] } = useKinds();
  const { data: instruments = [], isLoading } = useInstruments();

  const close = (next: boolean) => {
    onOpenChange(next);
    if (!next) {
      setStep({ name: "list" });
      setQuery("");
    }
  };
  const pick = (choice: AssetChoice) => {
    onPick(choice);
    close(false);
  };

  const classOf = (code: string): AssetClass => kinds.find((k) => k.code === code)?.class ?? "other";
  const kindName = (code: string) => kinds.find((k) => k.code === code)?.name ?? "";
  const known = only ?? instruments.filter((x) => !coins || COINS.includes(x.kind)).map(choiceOf);
  const q = query.trim().toLowerCase();
  const found = known.filter((x) => !q || x.name.toLowerCase().includes(q) || x.symbol.toLowerCase().includes(q));
  // Монета й стейблкоїн для людини одне й те саме: вид визначить пошук.
  const offered = kinds.filter((k) => k.code !== "stablecoin" && (!coins || k.code === "crypto"));

  const kindStep = step.name === "kind" ? step.kind : null;
  return (
    <Sheet
      nested
      open={open}
      onOpenChange={close}
      title={kindStep ? kindStep.name : step.name === "own" ? "Свій вид активу" : title}
      trailing={
        step.name !== "list" ? (
          <SheetTextButton type="button" onClick={() => setStep({ name: "list" })}>
            Назад
          </SheetTextButton>
        ) : undefined
      }
    >
      {step.name === "list" && (
        <>
          {known.length > 5 && <SearchField value={query} onChange={setQuery} label="Пошук серед ваших активів" placeholder="Пошук серед ваших" />}
          {isLoading && !only && <ActivityIndicator />}
          {found.length > 0 && (
            <Section caption={only ? undefined : "Ваші активи"}>
              <Group>
                {found.map((x) => (
                  <Row
                    key={x.id}
                    onClick={() => pick(x)}
                    leading={<ClassTile type={classOf(x.kind)} size={30} />}
                    title={x.name}
                    subtitle={[x.symbol !== x.name && x.symbol, kindName(x.kind)].filter(Boolean).join(", ")}
                    trailing={x.id === value?.id ? <HiCheck size={20} color="var(--m-accent)" aria-label="Обрано" /> : undefined}
                  />
                ))}
              </Group>
            </Section>
          )}
          {none && !q && (
            <Group>
              <Row
                onClick={() => {
                  none.onPick();
                  close(false);
                }}
                title={none.title}
              />
            </Group>
          )}
          {only && only.length === 0 && !none && <Footnote style={{ margin: 0 }}>На цьому рахунку ще немає активів. Спершу додайте купівлю або «Вже маю».</Footnote>}
          {!only && !q && (
            <Section caption={known.length > 0 ? "Новий актив" : "Що купили?"}>
              <Group>
                {offered.map((k) => (
                  <Row key={k.code} onClick={() => setStep({ name: "kind", kind: k })} leading={<ClassTile type={k.class} size={30} />} title={k.name} chevron />
                ))}
                {!coins && <Row onClick={() => setStep({ name: "own" })} leading={<ClassTile type="other" size={30} />} title="Свій вид…" chevron />}
              </Group>
            </Section>
          )}
        </>
      )}
      {kindStep && <NewAsset key={kindStep.code} kind={kindStep} onPick={(input) => pick(fresh(input))} />}
      {step.name === "own" && <NewKind onDone={(kind) => setStep({ name: "kind", kind })} />}
    </Sheet>
  );
}

function NewAsset({ kind, onPick }: { kind: InvestKind; onPick: (input: InvestInstrumentInput) => void }) {
  if (kind.code === "ovdp") return <Bonds onPick={onPick} />;
  if (kind.code === "crypto") return <Found kind="crypto" placeholder="Назва або код, напр. BTC" popular={POPULAR} onPick={onPick} />;
  if (["stock", "etf", "fund"].includes(kind.code)) return <Found kind={kind.code} placeholder="Назва або тікер, напр. VOO" onPick={onPick} manual />;
  if (kind.code === "currency") return <Money onPick={onPick} />;
  if (kind.code === "metal") return <Metals onPick={onPick} />;
  if (kind.code === "deposit") return <Deposit onPick={onPick} />;
  if (kind.code === "bond") return <OtherBond onPick={onPick} />;
  return <Manual kind={kind} onPick={onPick} />;
}

// ---------- ОВДП ----------

const SHOW = 40;

function Bonds({ onPick }: { onPick: (input: InvestInstrumentInput) => void }) {
  const [currency, setCurrency] = useState("UAH");
  const [query, setQuery] = useState("");
  const { data = [], isLoading, isError } = useQuery({ queryKey: ["invest", "bonds"], queryFn: getBondsApi, staleTime: 60 * 60 * 1000 });
  const q = query.trim().toUpperCase();
  const list = data.filter((b) => (q ? b.isin.includes(q) || b.name.toUpperCase().includes(q) || dayText(b.maturity).toUpperCase().includes(q) : b.currency === currency));
  const add = (b: BondOption) =>
    onPick({ kind: "ovdp", isin: b.isin, name: b.name, currency: b.currency, nominal: b.nominal, rate: b.rate, issue_date: b.issued, maturity_date: b.maturity, country: "UA" });
  return (
    <>
      <SearchField value={query} onChange={setQuery} label="Пошук облігації" placeholder="ISIN або дата погашення" />
      {!q && <Segmented label="Валюта облігації" value={currency} onChange={setCurrency} options={["UAH", "USD", "EUR"].map((value) => ({ value, label: currencyName(value) }))} />}
      {isLoading ? (
        <ActivityIndicator label="Завантажуємо список НБУ" />
      ) : (
        <Section caption={q ? undefined : "За датою погашення"}>
          <Group>
            {list.slice(0, SHOW).map((b) => (
              <Row
                key={b.isin}
                onClick={() => add(b)}
                title={`До ${dayText(b.maturity)}`}
                subtitle={b.isin}
                trailing={
                  <>
                    <span>{percent(b.rate, 2)}</span>
                    <Meta>купон на рік</Meta>
                  </>
                }
              />
            ))}
          </Group>
          <Footnote>
            {isError
              ? "Список НБУ зараз недоступний. Спробуйте трохи згодом."
              : list.length === 0
                ? "Такої облігації у списку немає. Перевірте ISIN: він починається з UA4000."
                : list.length > SHOW
                  ? `Показано ${SHOW} найближчих із ${list.length}. ISIN є в застосунку, де купували: Дія, monobank, Приват24.`
                  : "ISIN є в застосунку, де купували: Дія, monobank, Приват24."}
          </Footnote>
        </Section>
      )}
    </>
  );
}

// ---------- акції, фонди, монети ----------

const POPULAR: InvestInstrumentInput[] = [
  { kind: "crypto", symbol: "BTC", name: "Bitcoin", price_symbol: "bitcoin" },
  { kind: "crypto", symbol: "ETH", name: "Ethereum", price_symbol: "ethereum" },
  { kind: "stablecoin", symbol: "USDT", name: "Tether", price_symbol: "tether" },
  { kind: "stablecoin", symbol: "USDC", name: "USDC", price_symbol: "usd-coin" },
  { kind: "crypto", symbol: "SOL", name: "Solana", price_symbol: "solana" },
  { kind: "crypto", symbol: "BNB", name: "BNB", price_symbol: "binancecoin" },
].map((x) => ({ ...x, currency: "USD", price_source: x.kind === "crypto" ? "coingecko" : "" }));

function Found({ kind, placeholder, popular = [], manual, onPick }: { kind: string; placeholder: string; popular?: InvestInstrumentInput[]; manual?: boolean; onPick: (input: InvestInstrumentInput) => void }) {
  const [query, setQuery] = useState("");
  const [byHand, setByHand] = useState(false);
  const isMobile = useIsMobile();
  const q = useDebounce(query.trim(), 350);
  const { data = [], isFetching, isError } = useQuery({
    queryKey: ["invest", "search", kind, q],
    queryFn: () => searchInstrumentsApi(kind, q),
    enabled: q.length > 1 && !byHand,
    staleTime: 10 * 60 * 1000,
    retry: false,
  });
  const isCoin = kind === "crypto";
  // Та сама назва торгується на різних біржах: спершу показуємо обраний вид.
  const list = useMemo(() => [...data].sort((a, b) => Number(b.kind === kind) - Number(a.kind === kind)), [data, kind]);

  if (byHand) return <ByHand kind={kind} symbol={q} onPick={onPick} />;
  return (
    <>
      <SearchField autoFocus={!isMobile} value={query} onChange={setQuery} label="Пошук активу" placeholder={placeholder} />
      {q.length < 2 && popular.length > 0 && (
        <Group>
          {popular.map((x) => (
            <Row key={x.symbol} onClick={() => onPick(x)} title={x.name} trailing={<Meta>{x.symbol}</Meta>} />
          ))}
        </Group>
      )}
      {q.length > 1 && isFetching && data.length === 0 && <ActivityIndicator label="Шукаємо" />}
      {list.length > 0 && (
        <Group>
          {list.map((x) => (
            <Row
              key={x.id}
              onClick={() =>
                onPick({
                  kind: x.kind,
                  symbol: x.symbol,
                  name: x.name,
                  currency: x.currency,
                  exchange: x.exchange,
                  country: x.country,
                  ...(isCoin && { price_symbol: x.id, price_source: x.kind === "crypto" ? "coingecko" : "" }),
                })
              }
              title={x.name}
              subtitle={isCoin ? undefined : [x.exchange, x.country && countryName(x.country), x.currency].filter(Boolean).join(", ")}
              trailing={<Meta>{x.symbol}</Meta>}
            />
          ))}
        </Group>
      )}
      {q.length > 1 && !isFetching && list.length === 0 && (
        <Footnote style={{ margin: 0 }}>{isError ? "Пошук зараз недоступний." : "Нічого не знайшлося."} {manual || isCoin ? "Можна додати актив вручну." : ""}</Footnote>
      )}
      <Group>
        <Row onClick={() => setByHand(true)} title="Додати вручну" chevron />
      </Group>
    </>
  );
}

function ByHand({ kind, symbol: found, onPick }: { kind: string; symbol: string; onPick: (input: InvestInstrumentInput) => void }) {
  const [symbol, setSymbol] = useState(found.length <= 8 ? found.toUpperCase() : "");
  const [name, setName] = useState(found.length > 8 ? found : "");
  const [currency, setCurrency] = useState(kind === "fund" ? "UAH" : "USD");
  const ready = !!symbol.trim() || !!name.trim();
  return (
    <>
      <Group>
        <FieldRow title="Назва" placeholder="Як вам зручно" value={name} onChange={setName} />
        <FieldRow title={kind === "crypto" ? "Код монети" : "Тікер"} placeholder="Можна пропустити" autoCapitalize="characters" spellCheck={false} value={symbol} onChange={(v) => setSymbol(v.toUpperCase())} />
        <Row title="Валюта" trailing={<CurrencyPick label="Валюта активу" value={currency} onChange={setCurrency} />} />
      </Group>
      <PrimaryButton type="button" disabled={!ready} onClick={() => onPick({ kind, symbol: symbol.trim(), name: name.trim(), currency })}>
        Далі
      </PrimaryButton>
    </>
  );
}

// ---------- решта ----------

const Money = ({ onPick }: { onPick: (input: InvestInstrumentInput) => void }) => (
  <Group>
    {[
      ["USD", "Долари"],
      ["EUR", "Євро"],
      ["GBP", "Фунти стерлінгів"],
      ["PLN", "Злоті"],
      ["CHF", "Швейцарські франки"],
    ].map(([symbol, name]) => (
      <Row key={symbol} onClick={() => onPick({ kind: "currency", symbol, name, currency: symbol })} title={name} trailing={<Meta>{symbol}</Meta>} />
    ))}
  </Group>
);

const Metals = ({ onPick }: { onPick: (input: InvestInstrumentInput) => void }) => (
  <Section>
    <Group>
      {[
        ["XAU", "Золото"],
        ["XAG", "Срібло"],
        ["XPT", "Платина"],
        ["XPD", "Паладій"],
      ].map(([symbol, name]) => (
        <Row key={symbol} onClick={() => onPick({ kind: "metal", symbol, name, currency: "UAH" })} title={name} />
      ))}
    </Group>
    <Footnote>Кількість вкажете в грамах, ціну щодня беремо з курсу НБУ.</Footnote>
  </Section>
);

function Deposit({ onPick }: { onPick: (input: InvestInstrumentInput) => void }) {
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("UAH");
  const [rate, setRate] = useState("");
  const [until, setUntil] = useState("");
  const [payout, setPayout] = useState("monthly");
  return (
    <>
      <Group>
        <FieldRow title="Назва" placeholder="Напр. Депозит «Стандарт»" value={name} onChange={setName} />
        <NumberRow title="Ставка" unit="% на рік" value={rate} onChange={setRate} />
        <DateRow title="Закінчується" years={1} min={today()} value={until} onChange={setUntil} />
        <PickRow
          title="Відсотки"
          value={payout}
          onChange={setPayout}
          options={[
            { value: "monthly", label: "щомісяця" },
            { value: "end", label: "у кінці строку" },
            { value: "capitalize", label: "додаються до суми" },
          ]}
        />
        <Row title="Валюта" trailing={<CurrencyPick label="Валюта вкладу" value={currency} onChange={setCurrency} />} />
      </Group>
      <PrimaryButton
        type="button"
        disabled={!toNum(rate) || !until}
        onClick={() => onPick({ kind: "deposit", name: name.trim() || "Депозит", currency, rate: toNum(rate), maturity_date: until, payout })}
      >
        Далі
      </PrimaryButton>
    </>
  );
}

function OtherBond({ onPick }: { onPick: (input: InvestInstrumentInput) => void }) {
  const [name, setName] = useState("");
  const [isin, setIsin] = useState("");
  const [currency, setCurrency] = useState("UAH");
  const [nominal, setNominal] = useState("1 000");
  const [rate, setRate] = useState("");
  const [until, setUntil] = useState("");
  return (
    <>
      <Section>
        <Group>
          <FieldRow title="ISIN" placeholder="UA…, US…" autoCapitalize="characters" spellCheck={false} value={isin} onChange={(v) => setIsin(v.toUpperCase().replace(/\s/g, ""))} />
          <FieldRow title="Назва" placeholder="Напр. Облігації Нова пошта" value={name} onChange={setName} />
          <NumberRow title="Номінал" value={nominal} onChange={setNominal} />
          <Row title="Валюта" trailing={<CurrencyPick label="Валюта облігації" value={currency} onChange={setCurrency} />} />
          <NumberRow title="Купон" unit="% на рік" value={rate} onChange={setRate} />
          <DateRow title="Погашення" years={2} value={until} onChange={setUntil} />
        </Group>
        <Footnote>Графіка купонів таких облігацій у відкритих даних немає, тож кожну виплату додаватимете самі.</Footnote>
      </Section>
      <PrimaryButton
        type="button"
        disabled={isin.length < 9}
        onClick={() => onPick({ kind: "bond", isin, name: name.trim(), currency, nominal: toNum(nominal) || "0", rate: toNum(rate) || "0", maturity_date: until })}
      >
        Далі
      </PrimaryButton>
    </>
  );
}

function Manual({ kind, onPick }: { kind: InvestKind; onPick: (input: InvestInstrumentInput) => void }) {
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("UAH");
  return (
    <>
      <Section>
        <Group>
          <FieldRow title="Назва" placeholder={kind.class === "property" ? "Напр. Гараж" : "Як вам зручно"} value={name} onChange={setName} />
          <Row title="Валюта" trailing={<CurrencyPick label="Валюта активу" value={currency} onChange={setCurrency} />} />
        </Group>
        <Footnote>Ціну такого активу оновлюєте самі, коли вона зміниться.</Footnote>
      </Section>
      <PrimaryButton type="button" disabled={!name.trim()} onClick={() => onPick({ kind: kind.code, name: name.trim(), currency, price_source: "manual" })}>
        Далі
      </PrimaryButton>
    </>
  );
}

const CLASSES: { value: AssetClass; label: string }[] = [
  { value: "other", label: "Інше" },
  { value: "property", label: "Нерухомість" },
  { value: "funds", label: "Фонди" },
  { value: "stocks", label: "Акції" },
  { value: "bonds", label: "Облігації" },
  { value: "metals", label: "Метали" },
];

function NewKind({ onDone }: { onDone: (kind: InvestKind) => void }) {
  const client = useQueryClient();
  const [name, setName] = useState("");
  const [group, setGroup] = useState<AssetClass>("other");
  const [taxed, setTaxed] = useState(false);
  const create = useMutation({
    mutationFn: createKindApi,
    onSuccess: async (kind) => {
      await client.invalidateQueries({ queryKey: ["invest", "kinds"] });
      onDone(kind);
    },
    onError: showError("Не вдалося додати вид активу"),
  });
  return (
    <>
      <Group>
        <Row title={<RowInput $align="left" aria-label="Назва виду" placeholder="Напр. Колекційні монети" value={name} onChange={(e) => setName(e.target.value)} />} />
      </Group>
      <Section caption="До чого зарахувати в розподілі">
        <WrapRow role="group" aria-label="Група">
          {CLASSES.map((c) => (
            <Chip key={c.value} $active={group === c.value} onClick={() => setGroup(c.value)}>
              {c.label}
            </Chip>
          ))}
        </WrapRow>
      </Section>
      <Section>
        <Group>
          <Row title="Рахувати податок із прибутку" trailing={<Switch label="Рахувати податок із прибутку" checked={taxed} onChange={setTaxed} />} />
        </Group>
        <Footnote>Увімкніть для цінних паперів: 18% ПДФО і 5% військового збору.</Footnote>
      </Section>
      <PrimaryButton
        type="button"
        disabled={!name.trim() || create.isPending}
        onClick={() => create.mutate({ name: name.trim(), class: group, valuation: "manual", tax_group: taxed ? "securities" : "none", unit: "шт" })}
      >
        Створити
      </PrimaryButton>
    </>
  );
}
