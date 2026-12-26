import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";
import styled from "styled-components";

import { saveConnectionApi, syncConnectionApi, type ConnectionSource, type InvestAccount, type InvestConnectionInput, type InvestConnectionView } from "../../../services/apiInvest";
import { Footnote, Switch } from "../../../mobile/ui/Field";
import { Group, Row, Section } from "../../../mobile/ui/Group";
import { PrimaryButton, Sheet, SheetTextButton } from "../../../mobile/ui/Sheet";
import { AccountValue } from "../../../mobile/ui/PickedValue";
import { AccountSheet } from "./AccountSheet";
import { DateRow, FieldRow, FormError } from "./fields";
import { SOURCE_NAME, today } from "./format";
import { InvestAccountTile } from "./parts";
import { showError, useRefreshInvest } from "./useInvest";

// Підключення джерела: брокер, біржа або гаманець. Просимо лише доступ на
// читання, а для гаманця — публічну адресу. Seed-фраз і приватних ключів не
// питаємо ніколи.

const Steps = styled.ol`
  margin: 0;
  padding-left: 20px;
  font-size: 15px;
  line-height: 1.5;
  color: var(--m-label-2);

  li + li {
    margin-top: 6px;
  }

  li {
    text-wrap: pretty;
  }

  strong {
    font-weight: 600;
    color: var(--m-label);
  }
`;

interface SourceInfo {
  source: ConnectionSource;
  kinds: InvestAccount["kind"][];
  hint: string;
  steps: React.ReactNode[];
  after?: string;
}

const EXCHANGE_NOTE = "Якщо ключ дозволяє торгувати чи виводити гроші, програма попередить, і краще створити інший.";

const SOURCES: SourceInfo[] = [
  {
    source: "ibkr",
    kinds: ["broker"],
    hint: "Угоди, дивіденди, податки, комісії",
    steps: [
      <>
        На сайті брокера відкрийте <strong>Performance &amp; Reports → Flex Queries</strong>.
      </>,
      <>
        Створіть <strong>Activity Flex Query</strong> у форматі XML. Позначте Trades, Cash Transactions, Transfers, Corporate Actions, Open Positions і Cash Report. Номер запиту — це Query ID.
      </>,
      <>
        Там само увімкніть <strong>Flex Web Service</strong> і створіть токен. Скопіюйте його разом зі строком дії.
      </>,
    ],
    after: "Токен дає лише звіти: торгувати чи виводити гроші з ним не можна.",
  },
  {
    source: "binance",
    kinds: ["exchange"],
    hint: "Угоди, перекази, залишки",
    steps: [
      <>
        На Binance відкрийте <strong>API Management</strong> і створіть ключ.
      </>,
      <>
        Залиште тільки <strong>Enable Reading</strong>. Торгівлю та виведення не вмикайте.
      </>,
    ],
    after: EXCHANGE_NOTE,
  },
  {
    source: "whitebit",
    kinds: ["exchange"],
    hint: "Угоди, перекази, залишки",
    steps: [
      <>
        На WhiteBIT відкрийте <strong>API</strong> у налаштуваннях акаунта і створіть ключ.
      </>,
      <>Дозвольте лише перегляд історії та балансу.</>,
    ],
    after: "WhiteBIT вимикає ключ, яким не користувалися 14 днів. Ми оновлюємо дані щодня, тож він працюватиме.",
  },
  {
    source: "bybit",
    kinds: ["exchange"],
    hint: "Угоди, перекази, залишки",
    steps: [
      <>
        На Bybit відкрийте <strong>API</strong> у профілі й створіть System-generated ключ.
      </>,
      <>
        Оберіть <strong>Read-Only</strong>.
      </>,
    ],
    after: EXCHANGE_NOTE,
  },
  { source: "btc", kinds: ["wallet"], hint: "BTC за адресою", steps: [] },
  { source: "eth", kinds: ["wallet"], hint: "ETH, USDT, USDC за адресою", steps: [] },
  { source: "tron", kinds: ["wallet"], hint: "USDT (TRC-20) за адресою", steps: [] },
];

interface Props {
  accounts: InvestAccount[];
  /** Рахунки, у яких підключення вже є: по одному на рахунок. */
  taken: string[];
  accountId?: string;
  connection?: InvestConnectionView;
  onClose: () => void;
}

export function ConnectionSheet({ accounts, taken, accountId, connection, onClose }: Props) {
  const refresh = useRefreshInvest();
  const asked = accounts.find((a) => a.id === accountId);
  const [source, setSource] = useState<ConnectionSource | null>(connection?.source ?? null);
  const [form, setForm] = useState<InvestConnectionInput>({
    account_id: connection?.account_id ?? accountId ?? "",
    source: connection?.source ?? "ibkr",
    key: "",
    secret: "",
    query_id: "",
    address: "",
    sync_from: connection?.sync_from ?? "",
    expires_on: connection?.expires_on ?? "",
    auto_commit: connection?.auto_commit ?? true,
  });
  const [picking, setPicking] = useState<null | "account" | "new">(null);
  const [tried, setTried] = useState(false);
  const set = (change: Partial<InvestConnectionInput>) => setForm((f) => ({ ...f, ...change }));

  const info = SOURCES.find((s) => s.source === source);
  const isWallet = info?.kinds[0] === "wallet";
  const isBroker = source === "ibkr";
  const fits = (kinds: InvestAccount["kind"][]) => accounts.filter((a) => !a.is_archived && !taken.includes(a.id) && kinds.includes(a.kind));
  const account = accounts.find((a) => a.id === form.account_id);
  // Дванадцять слів — це seed-фраза. Не беремо її, навіть якщо вставили помилково.
  const seed = form.address.trim().split(/\s+/).length > 3;

  const choose = (s: SourceInfo) => {
    setSource(s.source);
    setTried(false);
    const list = fits(s.kinds);
    const named = list.find((a) => a.institution.toLowerCase().includes(SOURCE_NAME[s.source].toLowerCase()));
    set({ source: s.source, account_id: asked ? asked.id : (named ?? (list.length === 1 ? list[0] : undefined))?.id ?? "" });
  };

  const save = useMutation({
    mutationFn: async () => {
      const saved = await saveConnectionApi(connection?.id, form);
      await syncConnectionApi(saved.id);
      return saved;
    },
    onSuccess: async (saved) => {
      await refresh();
      if (saved.warning) toast(saved.warning, { duration: 9000 });
      else toast.success("Підключено, завантажуємо історію");
      onClose();
    },
    onError: showError("Не вдалося підключити. Перевірте дані"),
  });

  const problem = connection
    ? ""
    : !form.account_id
      ? "Оберіть рахунок"
      : isWallet
        ? form.address.trim() && !seed
          ? ""
          : "Вставте публічну адресу гаманця"
        : !form.key.trim()
          ? `Вставте ${isBroker ? "токен" : "API-ключ"}`
          : isBroker
            ? form.query_id.trim()
              ? ""
              : "Вкажіть Query ID"
            : form.secret.trim()
              ? ""
              : "Вставте секрет";
  const submit = () => {
    setTried(true);
    if (!problem) save.mutate();
  };
  const keep = connection ? "Збережено, не змінювати" : "";

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={source ? SOURCE_NAME[source] : "Що підключити"}
      trailing={
        source && !connection ? (
          <SheetTextButton type="button" onClick={() => setSource(null)}>
            Назад
          </SheetTextButton>
        ) : undefined
      }
      footer={
        info ? (
          <>
            {tried && problem && (
              <FormError role="alert" style={{ marginBottom: 10 }}>
                {problem}
              </FormError>
            )}
            <PrimaryButton type="button" disabled={save.isPending} onClick={submit}>
              {save.isPending ? "Перевіряємо…" : connection ? "Зберегти" : "Підключити"}
            </PrimaryButton>
          </>
        ) : undefined
      }
    >
      {!info ? (
        <Section>
          <Group>
            {SOURCES.filter((s) => !asked || s.kinds.includes(asked.kind)).map((s) => (
              <Row key={s.source} onClick={() => choose(s)} leading={<InvestAccountTile account={{ kind: s.kinds[0], institution: SOURCE_NAME[s.source] }} size={30} />} title={SOURCE_NAME[s.source]} subtitle={s.hint} chevron />
            ))}
          </Group>
          <Footnote>
            {asked && !SOURCES.some((s) => s.kinds.includes(asked.kind))
              ? "Для цього рахунку автоматичного підключення немає: завантажуйте файл або додавайте операції вручну."
              : "Дія, ПриватБанк, ICU, Inzhur та Freedom24 доступу для програм не дають: їхні операції завантажуйте файлом."}
          </Footnote>
        </Section>
      ) : (
        <>
          {info.steps.length > 0 && !connection && (
            <Steps>
              {info.steps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </Steps>
          )}
          <Section>
            <Group>
              {!connection && <Row onClick={() => setPicking("account")} title="Рахунок" trailing={<AccountValue account={account} />} chevron />}
              {isWallet ? (
                <FieldRow title="Адреса" placeholder={connection?.hint || "Публічна адреса"} autoCapitalize="none" autoCorrect="off" spellCheck={false} value={form.address} onChange={(address) => set({ address })} />
              ) : (
                <>
                  <FieldRow title={isBroker ? "Токен" : "API-ключ"} type="password" autoComplete="off" autoCapitalize="none" placeholder={keep || "Вставте"} value={form.key} onChange={(key) => set({ key })} />
                  {isBroker ? (
                    <FieldRow title="Query ID" inputMode="numeric" placeholder={keep || "Номер запиту"} value={form.query_id} onChange={(query_id) => set({ query_id })} />
                  ) : (
                    <FieldRow title="Секрет" type="password" autoComplete="off" autoCapitalize="none" placeholder={keep || "Вставте"} value={form.secret} onChange={(secret) => set({ secret })} />
                  )}
                </>
              )}
              {isBroker && <DateRow title="Токен діє до" years={1} min={today()} value={form.expires_on} onChange={(expires_on) => set({ expires_on })} />}
            </Group>
            <Footnote>
              {seed
                ? "Схоже на seed-фразу. Її не можна вводити ніде, крім самого гаманця. Потрібна лише публічна адреса."
                : isWallet
                  ? "Адреса публічна, з нею не можна нічого зняти. Seed-фразу чи приватний ключ ми не просимо ніколи."
                  : isBroker
                    ? `${info.after} Нагадаємо, коли строк токена добігатиме кінця.`
                    : info.after}
            </Footnote>
          </Section>
          <Section>
            <Group>
              <DateRow title="Брати операції з" years={-1} hint={form.sync_from ? undefined : isWallet ? "Поки з першої" : "Поки з початку минулого року"} max={today()} value={form.sync_from} onChange={(sync_from) => set({ sync_from })} />
              <Row title="Додавати нові операції автоматично" trailing={<Switch label="Додавати нові операції автоматично" checked={form.auto_commit} onChange={(auto_commit) => set({ auto_commit })} />} />
            </Group>
            <Footnote>{form.auto_commit ? "Перше завантаження однаково покажемо для перевірки." : "Кожне оновлення чекатиме на ваше підтвердження."}</Footnote>
          </Section>
        </>
      )}
      <Sheet nested open={picking === "account"} onOpenChange={(open) => !open && setPicking(null)} title="Рахунок">
        <Group>
          {info &&
            fits(info.kinds).map((a) => (
              <Row
                key={a.id}
                onClick={() => {
                  set({ account_id: a.id });
                  setPicking(null);
                }}
                leading={<InvestAccountTile account={a} size={30} />}
                title={a.name}
              />
            ))}
          <Row onClick={() => setPicking("new")} title="Новий рахунок…" chevron />
        </Group>
      </Sheet>
      {picking === "new" && <AccountSheet nested open onOpenChange={() => setPicking(null)} onSaved={(a) => set({ account_id: a.id })} />}
    </Sheet>
  );
}
