import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { addYears, format, parseISO, subDays } from "date-fns";
import toast from "react-hot-toast";
import styled from "styled-components";

import { getTaxRulesApi, resetTaxRuleApi, saveTaxRuleApi, type InvestTaxRule } from "../../../services/apiInvest";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { Footnote, RowInput, Switch, TextAction } from "../../../mobile/ui/Field";
import { Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { ConfirmSheet } from "../../../mobile/ui/ConfirmSheet";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { SettingsScreen } from "../Settings/SettingsScreen";
import { DataState } from "./DataState";
import { add, toInput, toNum } from "./decimal";
import { DateRow, FieldRow, NumberRow, PickRow } from "./fields";
import { dayText, exact, percent, today } from "./format";
import { Lead } from "./parts";
import { showError, useRefreshInvest } from "./useInvest";

// Ставки й пільги з датами дії. Закон зміниться — правлять тут, а не в програмі.
// Вбудоване правило не зникає: його завжди можна повернути.

const GROUPS: { key: string; title: string }[] = [
  { key: "securities", title: "Акції, ETF, фонди" },
  { key: "dividends_foreign", title: "Дивіденди з-за кордону" },
  { key: "dividends_ua", title: "Дивіденди українських компаній" },
  { key: "interest_foreign", title: "Іноземні відсотки й купони" },
  { key: "gov_bonds", title: "ОВДП" },
  { key: "deposit", title: "Депозити" },
  { key: "crypto", title: "Криптовалюта" },
  { key: "staking", title: "Стейкінг" },
];

const METHODS = [
  { value: "profit", label: "з прибутку" },
  { value: "gross", label: "з усієї суми продажу" },
  { value: "income", label: "з отриманої суми" },
  { value: "withheld", label: "утримують самі" },
  { value: "exempt", label: "без податку" },
  { value: "review", label: "уточнити в бухгалтера" },
];

const period = (r: InvestTaxRule) => (r.valid_to ? (r.valid_to < today() ? `діяло до ${dayText(r.valid_to)}` : `з ${dayText(r.valid_from)} до ${dayText(r.valid_to)}`) : `з ${dayText(r.valid_from)}`);

function summary(r: InvestTaxRule) {
  if (r.method === "exempt") return "Без податку";
  const rate = percent(add(r.income_tax, r.military_tax), 2);
  if (r.method === "withheld") return `${rate}, утримують самі`;
  if (r.method === "review") return `${rate}, уточнити`;
  return `${rate} ${METHODS.find((m) => m.value === r.method)?.label ?? ""}`;
}

const Accent = styled.span`
  color: var(--m-accent);
`;

/** next — нова ставка, що змінить це правило з певної дати: старі роки рахуються, як рахувалися. */
function RuleSheet({ rule, next, onNext, onClose }: { rule: InvestTaxRule; next?: boolean; onNext: () => void; onClose: () => void }) {
  const refresh = useRefreshInvest();
  const [form, setForm] = useState({ ...rule, ...(next && { valid_from: `${new Date().getFullYear() + 1}-01-01`, valid_to: "", source: "", note: "" }), income_tax: toInput(rule.income_tax), military_tax: toInput(rule.military_tax), exempt: toInput(rule.exempt) });
  const [asking, setAsking] = useState(false);
  const set = (change: Partial<typeof form>) => setForm({ ...form, ...change });
  const done = async (text: string) => {
    await refresh();
    toast.success(text);
    onClose();
  };
  const save = useMutation({
    mutationFn: async () => {
      await saveTaxRuleApi(next ? undefined : rule.id, { ...form, income_tax: toNum(form.income_tax) || "0", military_tax: toNum(form.military_tax) || "0", exempt: toNum(form.exempt) || "0", exempt_base: toNum(form.exempt) ? form.exempt_base || "profit" : "" });
      const eve = format(subDays(parseISO(form.valid_from), 1), "yyyy-MM-dd");
      if (next && eve >= rule.valid_from && (!rule.valid_to || rule.valid_to > eve)) await saveTaxRuleApi(rule.id, { ...rule, valid_to: eve });
    },
    onSuccess: () => done(next ? "Нову ставку додано" : "Правило змінено, податки перераховано"),
    onError: showError("Не вдалося зберегти правило"),
  });
  const reset = useMutation({ mutationFn: () => resetTaxRuleApi(rule.id), onSuccess: () => done(rule.base_id ? "Повернуто початкове правило" : "Ставку видалено"), onError: showError("Не вдалося прибрати зміни") });
  const taxed = !["exempt", "withheld"].includes(form.method);

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={next ? "Нова ставка" : "Змінити ставку"}
      footer={
        <PrimaryButton type="button" disabled={!form.name.trim() || !form.valid_from || save.isPending} onClick={() => save.mutate()}>
          Зберегти
        </PrimaryButton>
      }
    >
      <Section caption={GROUPS.find((g) => g.key === rule.group)?.title}>
        <Group>
          <PickRow title="Податок" value={form.method} options={METHODS} onChange={(method) => set({ method })} />
          {form.method !== "exempt" && <NumberRow title="ПДФО" unit="%" value={form.income_tax} onChange={(income_tax) => set({ income_tax })} />}
          {form.method !== "exempt" && <NumberRow title="Військовий збір" unit="%" value={form.military_tax} onChange={(military_tax) => set({ military_tax })} />}
          <DateRow title="Діє з" value={form.valid_from} onChange={(valid_from) => set({ valid_from })} />
          {form.valid_to ? (
            <DateRow title="Діє до" value={form.valid_to} onChange={(valid_to) => set({ valid_to })} />
          ) : (
            <Row title="Діє до" subtitle="Поки безстроково" trailing={<TextAction onClick={() => set({ valid_to: format(subDays(addYears(parseISO(form.valid_from || today()), 1), 1), "yyyy-MM-dd") })}>Вказати</TextAction>} />
          )}
        </Group>
      </Section>
      {taxed && (
        <Section caption="Пільга">
          <Group>
            <NumberRow title="Без податку до" unit="₴ на рік" placeholder="немає" value={form.exempt} onChange={(exempt) => set({ exempt })} />
            {toNum(form.exempt) && (
              <PickRow
                title="Що порівнюємо"
                value={form.exempt_base || "profit"}
                onChange={(exempt_base) => set({ exempt_base })}
                options={[
                  { value: "profit", label: "прибуток" },
                  { value: "proceeds", label: "суму продажів" },
                ]}
              />
            )}
          </Group>
        </Section>
      )}
      {form.method === "profit" && (
        <Group>
          <Row title="Збиток переноситься на наступні роки" trailing={<Switch label="Збиток переноситься" checked={form.loss_carry} onChange={(loss_carry) => set({ loss_carry })} />} />
          <Row title="Комісії зменшують прибуток" trailing={<Switch label="Комісії зменшують прибуток" checked={form.deduct_fees} onChange={(deduct_fees) => set({ deduct_fees })} />} />
          {form.group === "crypto" && <Row title="Обмін монет оподатковується" trailing={<Switch label="Обмін монет оподатковується" checked={form.swap_taxed} onChange={(swap_taxed) => set({ swap_taxed })} />} />}
        </Group>
      )}
      <Section>
        <Group>
          <FieldRow title="Підстава" placeholder="Стаття закону" value={form.source} onChange={(source) => set({ source })} />
          {(next || rule.own || !rule.note) && <Row title={<RowInput $align="left" aria-label="Примітка" name="note" autoComplete="off" placeholder="Примітка" value={form.note} onChange={(e) => set({ note: e.target.value })} />} />}
        </Group>
        {rule.note && !next && <Footnote>{rule.note}</Footnote>}
      </Section>
      {!next && (
        <Group>
          <Row onClick={onNext} title={<Accent>Додати ставку з іншої дати</Accent>} subtitle="Коли закон змінюється не заднім числом" />
          {rule.own && <Row onClick={() => setAsking(true)} title={<Accent>{rule.base_id ? "Повернути початкове правило" : "Видалити цю ставку"}</Accent>} />}
        </Group>
      )}
      <ConfirmSheet
        open={asking}
        onOpenChange={setAsking}
        message={rule.base_id ? "Ваші зміни в цьому правилі зникнуть, а податки перерахуються." : "Ставка зникне, а податки перерахуються. Перевірте, щоб на ці дати діяла інша."}
        actions={[{ label: rule.base_id ? "Повернути" : "Видалити", onSelect: () => reset.mutate() }]}
      />
    </Sheet>
  );
}

export default function InvestTaxRules() {
  usePageTitle("Ставки й пільги");
  const query = useQuery({ queryKey: ["invest", "tax-rules"], queryFn: getTaxRulesApi });
  const data = query.data ?? [];
  const [rule, setRule] = useState<InvestTaxRule | null>(null);
  const [next, setNext] = useState(false);
  const [past, setPast] = useState(false);
  const isPast = (r: InvestTaxRule) => !!r.valid_to && r.valid_to.slice(0, 4) < today().slice(0, 4);
  const now = data.filter((r) => !isPast(r));
  const old = data.filter(isPast);
  const row = (r: InvestTaxRule) => (
    <Row
      key={r.id}
      onClick={() => {
        setNext(false);
        setRule(r);
      }}
      title={summary(r)}
      subtitle={[period(r), Number(r.exempt) > 0 && `пільга до ${exact(r.exempt, "UAH")}`, r.optional && "за вашим вибором"].filter(Boolean).join(", ")}
      wrapSubtitle
      trailing={r.own ? <Meta>змінено</Meta> : undefined}
      chevron
    />
  );
  const groups = (rules: InvestTaxRule[]) =>
    GROUPS.map((g) => {
      const items = rules.filter((r) => r.group === g.key);
      return (
        items.length > 0 && (
          <Section key={g.key} title={g.title}>
            <Group>{items.map(row)}</Group>
          </Section>
        )
      );
    });

  return (
    <SettingsScreen title="Ставки й пільги" backLabel="Податки" backTo="/investments/taxes">
      <Lead>За цими правилами рахуємо податки. Коли закон зміниться, виправте тут ставку чи дату, і звіт перерахується.</Lead>
      {!query.data && <DataState query={query} />}
      {groups(now)}
      {old.length > 0 && (
        <Group>
          <Row onClick={() => setPast(!past)} title="Правила минулих років" trailing={<Meta>{old.length}</Meta>} expanded={past} />
        </Group>
      )}
      {past && groups(old)}
      {rule && <RuleSheet key={rule.id + next} rule={rule} next={next} onNext={() => setNext(true)} onClose={() => setRule(null)} />}
    </SettingsScreen>
  );
}
