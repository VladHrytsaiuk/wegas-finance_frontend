import type { InvestFreeMoney } from "../../../services/apiInvest";
import { Footnote, Switch } from "../../../mobile/ui/Field";
import { Amount, Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { Sheet, SheetTextButton } from "../../../mobile/ui/Sheet";
import { exact, isZero, money, percent } from "./format";
import { Picklist } from "./fields";
import { useInvestSettings, useSaveInvestSettings } from "./useInvest";
import { balanceText, useAmountsHidden } from "../../../utils/privacy";

// Звідки береться число «вільні гроші»: що на рахунках, скільки лишити на чорний
// день. Кожен рядок можна змінити просто тут.

const MONTHS = [1, 2, 3, 4, 5, 6, 9, 12].map((n) => ({ value: String(n), label: `${n} міс.` }));

export function FreeMoneySheet({ free, onClose }: { free: InvestFreeMoney; onClose: () => void }) {
  useAmountsHidden();
  const { data: settings } = useInvestSettings();
  const save = useSaveInvestSettings();
  const toggle = (id: string, on: boolean) => {
    const out = new Set(settings?.excluded_accounts ?? []);
    if (on) out.delete(id);
    else out.add(id);
    save.mutate({ excluded_accounts: [...out] });
  };
  const uah = (value: string) => money(value, "UAH");
  const own = free.accounts.filter((a) => !a.reason || a.included || settings?.excluded_accounts?.includes(a.id));
  const rest = free.accounts.filter((a) => !own.includes(a));

  return (
    <Sheet
      open
      hideCancel
      onOpenChange={(open) => !open && onClose()}
      title="Вільні гроші"
      trailing={
        <SheetTextButton type="button" $bold onClick={onClose}>
          Готово
        </SheetTextButton>
      }
    >
      <Section>
        <Group>
          <Row title="На рахунках у бюджеті" trailing={<Amount>{uah(free.cash)}</Amount>} />
          <Row
            title="Подушка безпеки"
            subtitle={`У середньому витрачаєте ${uah(free.expenses)} на місяць`}
            wrapSubtitle
            trailing={
              <Picklist label="На скільки місяців подушка" value={String(settings?.cushion_months ?? free.cushion_months)} options={MONTHS} onChange={(value) => save.mutate({ cushion_months: Number(value) })} />
            }
          />
          <Row title="Потрібно на подушку" trailing={<Amount>{uah(free.cushion)}</Amount>} />
          {!isZero(free.cushion_held) && <Row title="З них уже відкладено" trailing={<Amount>{uah(free.cushion_held)}</Amount>} />}
          <Row title={<strong>Можна інвестувати</strong>} trailing={<Amount $tone={isZero(free.free) ? "default" : "income"}>{uah(free.free)}</Amount>} />
        </Group>
        <Footnote>
          {isZero(free.free)
            ? `До подушки бракує ${uah(free.missing)}. Спершу краще зібрати її: так не доведеться продавати активи в невдалий момент.`
            : "Це те, що лишиться на рахунках понад подушку. Вкладати все одразу не обов'язково."}
        </Footnote>
      </Section>
      {!isZero(free.income) && (
        <Section caption={`У середньому за ${free.months} міс.`}>
          <Group>
            <Row title="Доходи" trailing={<Amount>{uah(free.income)}</Amount>} />
            <Row title="Витрати" trailing={<Amount>{uah(free.expenses)}</Amount>} />
            <Row title="Лишається щомісяця" subtitle={`${percent(free.savings_rate, 0)} доходу`} trailing={<Amount>{uah(free.monthly)}</Amount>} />
          </Group>
        </Section>
      )}
      <Section caption="Які рахунки враховувати">
        <Group>
          {own.map((a) => (
            <Row
              key={a.id}
              title={a.name}
              subtitle={balanceText(exact(a.balance, a.currency))}
              trailing={<Switch label={`Враховувати ${a.name}`} checked={a.included} disabled={save.isPending} onChange={(on) => toggle(a.id, on)} />}
            />
          ))}
          {rest.map((a) => (
            <Row key={a.id} title={a.name} subtitle={a.reason} wrapSubtitle trailing={<Meta>{balanceText(exact(a.balance, a.currency))}</Meta>} />
          ))}
        </Group>
      </Section>
    </Sheet>
  );
}
