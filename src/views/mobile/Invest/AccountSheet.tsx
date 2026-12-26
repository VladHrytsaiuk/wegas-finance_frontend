import type { InvestPlace } from "../../../services/apiInvestPlaces";
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";

import { saveInvestAccountApi, type InvestAccount, type InvestAccountInput, type InvestAccountKind } from "../../../services/apiInvest";
import { useBanks } from "../../../hooks/useBanks";
import { Footnote, Switch } from "../../../mobile/ui/Field";
import { Group, Row, Section } from "../../../mobile/ui/Group";
import { PrimaryButton, Sheet, SheetTextButton } from "../../../mobile/ui/Sheet";
import { CurrencyPick, FieldRow, PickRow } from "./fields";
import { InvestAccountTile } from "./parts";
import { showError, useRefreshInvest, usePlaces } from "./useInvest";

// Інвестиційний рахунок: де саме лежить актив. Для відомих місць усе заповнено
// наперед, лишається натиснути «Додати».

interface Place {
  name: string;
  kind: InvestAccountKind;
  currency: string;
  /** Спершу поповнюєте, потім купуєте — чи платите одразу з картки. */
  cash: boolean;
  title?: string;
}

interface PlaceGroup {
  caption: string;
  items: Place[];
}

const GROUPS: [string, InvestAccountKind[]][] = [
  ["Банки й застосунки", ["bank"]],
  ["Брокери", ["broker"]],
  ["Криптобіржі й гаманці", ["exchange", "wallet"]],
];

// Поки сервер не віддав список (старий бекенд чи немає звʼязку).
const FALLBACK: Pick<InvestPlace, "name" | "kind" | "currency" | "track_cash" | "is_archived">[] = (
  [
    ["Дія", "bank", "UAH", false],
    ["Inzhur", "broker", "UAH", false],
    ["Interactive Brokers", "broker", "USD", true],
    ["Freedom24", "broker", "USD", true],
    ["ICU", "broker", "UAH", true],
    ["Binance", "exchange", "USD", true],
    ["WhiteBIT", "exchange", "UAH", true],
    ["Bybit", "exchange", "USD", true],
    ["Власний гаманець", "wallet", "USD", false],
  ] as const
).map(([name, kind, currency, track_cash]) => ({ name, kind, currency, track_cash, is_archived: false }));

// Є завжди, хоч би що було в списку з адмін-панелі.
const OTHER: PlaceGroup = {
  caption: "Інше",
  items: [
    { name: "Готівка вдома", kind: "other", currency: "USD", cash: false },
    { name: "Інше місце", kind: "other", currency: "UAH", cash: false, title: "" },
  ],
};

const KINDS: { value: InvestAccountKind; label: string }[] = [
  { value: "bank", label: "банк" },
  { value: "broker", label: "брокер" },
  { value: "exchange", label: "біржа" },
  { value: "wallet", label: "гаманець" },
  { value: "other", label: "інше" },
];

// eslint-disable-next-line react-refresh/only-export-components
export const LOT_METHODS = [
  { value: "fifo", label: "куплені раніше" },
  { value: "lifo", label: "куплені останніми" },
  { value: "hifo", label: "найдорожчі" },
  { value: "avg", label: "за середньою ціною" },
];

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  account?: InvestAccount;
  nested?: boolean;
  onSaved?: (account: InvestAccount) => void;
}

const inputOf = (a: InvestAccount): InvestAccountInput => ({
  name: a.name,
  kind: a.kind,
  institution: a.institution,
  currency: a.currency,
  lot_method: a.lot_method,
  track_cash: a.track_cash,
  is_archived: a.is_archived,
  note: a.note,
});

export function AccountSheet({ open, onOpenChange, account, nested, onSaved }: Props) {
  const refresh = useRefreshInvest();
  const [form, setForm] = useState<InvestAccountInput | null>(account ? inputOf(account) : null);
  const places = usePlaces();
  const banks = useBanks();
  const known = (places.data ?? FALLBACK)
    .filter((p) => !p.is_archived)
    .map((p): Place => ({ name: p.name, kind: p.kind, currency: p.currency, cash: p.track_cash }));
  // Банки спільні з картками; депозит чи облігації можуть бути в будь-якому.
  const all = [
    ...known,
    ...banks
      .filter((b) => !b.is_archived && !known.some((p) => p.name.toLowerCase() === b.name.toLowerCase()))
      .map((b): Place => ({ name: b.name, kind: "bank", currency: "UAH", cash: false })),
  ];
  const groups: PlaceGroup[] = [
    ...GROUPS.map(([caption, kinds]) => ({ caption, items: all.filter((p) => kinds.includes(p.kind)) })).filter((g) => g.items.length > 0),
    OTHER,
  ];
  const set = (change: Partial<InvestAccountInput>) => setForm((f) => f && { ...f, ...change });
  const save = useMutation({
    mutationFn: (data: InvestAccountInput) => saveInvestAccountApi(account?.id, data),
    onSuccess: async (saved) => {
      await refresh();
      toast.success(account ? "Рахунок змінено" : "Рахунок додано");
      onSaved?.(saved);
      onOpenChange(false);
    },
    onError: showError("Не вдалося зберегти рахунок"),
  });

  const choose = (p: Place) =>
    setForm({ name: p.title ?? p.name, kind: p.kind, institution: p.title === "" ? "" : p.name, currency: p.currency, lot_method: "", track_cash: p.cash, is_archived: false, note: "" });

  return (
    <Sheet
      nested={nested}
      open={open}
      onOpenChange={onOpenChange}
      title={account ? "Змінити рахунок" : form ? "Новий рахунок" : "Де тримаєте?"}
      trailing={
        form && !account ? (
          <SheetTextButton type="button" onClick={() => setForm(null)}>
            Назад
          </SheetTextButton>
        ) : undefined
      }
      footer={
        form ? (
          <PrimaryButton type="button" disabled={!form.name.trim() || save.isPending} onClick={() => save.mutate({ ...form, name: form.name.trim() })}>
            {account ? "Зберегти" : "Додати рахунок"}
          </PrimaryButton>
        ) : undefined
      }
    >
      {!form &&
        groups.map((group) => (
          <Section key={group.caption} caption={group.caption}>
            <Group>
              {group.items.map((p) => (
                <Row key={p.name} onClick={() => choose(p)} leading={<InvestAccountTile account={{ kind: p.kind, institution: p.name }} size={30} />} title={p.name} chevron />
              ))}
            </Group>
          </Section>
        ))}
      {form && (
        <>
          <Group>
            <FieldRow title="Назва" placeholder="Напр. ОВДП у monobank" value={form.name} onChange={(name) => set({ name })} />
            {/* Без грошей на рахунку валюта є лише в самих активів: приват продає ОВДП і в гривні, і в доларах, і в євро. */}
            {form.track_cash && <Row title="Основна валюта" trailing={<CurrencyPick label="Валюта рахунку" value={form.currency} onChange={(currency) => set({ currency })} />} />}
            <PickRow title="Що це" value={form.kind} onChange={(kind) => set({ kind: kind as InvestAccountKind })} options={KINDS} />
            {account && (
              <PickRow
                title="Продаються першими"
                value={form.lot_method}
                onChange={(lot_method) => set({ lot_method })}
                options={[{ value: "", label: "як у параметрах" }, ...LOT_METHODS]}
              />
            )}
          </Group>
          <Section>
            <Group>
              <Row title="Спершу поповнення, потім купівля" trailing={<Switch label="Спершу поповнення, потім купівля" checked={form.track_cash} onChange={(track_cash) => set({ track_cash })} />} />
            </Group>
            <Footnote>
              {form.track_cash
                ? "Так у брокера чи на біржі: переказали гроші, вони лежать на рахунку, і за них купуєте."
                : "Так у Дії чи monobank: кожна купівля одразу списується з картки, а виплати приходять на неї."}
            </Footnote>
          </Section>
        </>
      )}
    </Sheet>
  );
}
