import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";

import { saveInvestGoalApi, type InvestGoal, type InvestGoalInput } from "../../../services/apiInvest";
import { Footnote, Switch } from "../../../mobile/ui/Field";
import { Group, Row, Section } from "../../../mobile/ui/Group";
import { Segmented } from "../../../mobile/ui/Segmented";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { isPositive, toInput, toNum } from "./decimal";
import { CurrencyPick, DateRow, FieldRow, FormError, NumberRow } from "./fields";
import { money, today } from "./format";
import { showError, usePortfolio, useRefreshInvest } from "./useInvest";

// Ціль інвестицій: подушка безпеки або конкретна сума до дати. Що на неї вже є,
// рахуємо самі: з вибраних рахунків чи частки портфеля.

type Source = InvestGoalInput["source"];

export function InvestGoalSheet({ goal, onClose, onSaved }: { goal?: InvestGoal; onClose: () => void; onSaved?: (id: string) => void }) {
  const refresh = useRefreshInvest();
  const { data: portfolio } = usePortfolio();
  const [kind, setKind] = useState<InvestGoalInput["kind"]>(goal?.kind ?? "goal");
  const [name, setName] = useState(goal?.name ?? "");
  const [target, setTarget] = useState(toInput(goal?.target));
  const [currency, setCurrency] = useState(goal?.currency ?? "UAH");
  const [date, setDate] = useState(goal?.target_date ?? "");
  const [monthly, setMonthly] = useState(toInput(goal?.monthly));
  const [source, setSource] = useState<Source>(goal?.source ?? "accounts");
  const [share, setShare] = useState(toInput(goal?.share));
  const [saved, setSaved] = useState(toInput(goal?.saved));
  const [ids, setIds] = useState<string[]>(goal?.account_ids ?? []);
  const [tried, setTried] = useState(false);

  const cushion = kind === "cushion";
  const accounts = (portfolio?.accounts ?? []).filter((a) => !a.is_archived || ids.includes(a.id));
  const problem = !cushion && !name.trim()
    ? "Вкажіть назву"
    : !cushion && !isPositive(toNum(target))
      ? "Вкажіть, скільки треба зібрати"
      : date && date <= today()
        ? "Дата має бути в майбутньому"
        : source === "share" && (!isPositive(toNum(share)) || Number(toNum(share)) > 100)
          ? "Частка — від 1 до 100%"
          : "";

  const save = useMutation({
    mutationFn: () =>
      saveInvestGoalApi(goal?.id, {
        kind,
        name: name.trim() || "Подушка безпеки",
        target: toNum(target) || "0",
        currency,
        target_date: date,
        monthly: toNum(monthly) || "0",
        source,
        share: source === "share" ? toNum(share) : "0",
        account_ids: source === "accounts" ? ids : [],
        saved: source === "manual" ? toNum(saved) || "0" : "0",
      }),
    onSuccess: async (result) => {
      await refresh();
      toast.success(goal ? "Ціль змінено" : "Ціль додано");
      onSaved?.(result.id);
      onClose();
    },
    onError: showError("Не вдалося зберегти ціль"),
  });

  const sources: { value: Source; label: string }[] = [
    { value: "accounts", label: "Рахунки" },
    ...(cushion ? [{ value: "cash" as const, label: "Гроші в бюджеті" }] : [{ value: "share" as const, label: "Частка портфеля" }]),
    { value: "manual", label: "Вручну" },
  ];

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={goal ? "Змінити ціль" : "Нова ціль"}
      footer={
        <>
          {tried && problem && <FormError role="alert" style={{ marginBottom: 10 }}>{problem}</FormError>}
          <PrimaryButton
            type="button"
            disabled={save.isPending}
            onClick={() => {
              setTried(true);
              if (!problem) save.mutate();
            }}
          >
            {goal ? "Зберегти" : "Додати ціль"}
          </PrimaryButton>
        </>
      }
    >
      {!goal && (
        <Segmented
          label="Яка ціль"
          value={kind}
          onChange={(value) => {
            setKind(value);
            if (value === "cushion" && source === "share") setSource("accounts");
            if (value === "goal" && source === "cash") setSource("accounts");
          }}
          options={[
            { value: "goal", label: "Накопичити" },
            { value: "cushion", label: "Подушка безпеки" },
          ]}
        />
      )}
      <Section>
        <Group>
          <FieldRow title="Назва" placeholder={cushion ? "Подушка безпеки" : "Напр. Внесок за квартиру"} value={name} onChange={setName} />
          <NumberRow
            title="Скільки треба"
            placeholder={cushion ? "Порахуємо" : "0"}
            value={target}
            onChange={setTarget}
            after={<CurrencyPick label="Валюта цілі" value={currency} onChange={setCurrency} />}
          />
          <DateRow title="До якої дати" years={3} min={today()} value={date} onChange={setDate} />
          <NumberRow title="Внесок щомісяця" unit={currency} value={monthly} onChange={setMonthly} />
        </Group>
        {cushion && <Footnote>Якщо суму не вказати, візьмемо ваші середні витрати, помножені на кількість місяців із параметрів.</Footnote>}
      </Section>
      <Section caption="Що вже є на цю ціль">
        <Segmented label="Звідки брати накопичене" value={source} onChange={setSource} options={sources} />
        {source === "accounts" && (
          <Group>
            {accounts.map((a) => (
              <Row
                key={a.id}
                title={a.name}
                subtitle={portfolio && money(a.value, portfolio.currency)}
                trailing={<Switch label={a.name} checked={ids.includes(a.id)} onChange={(on) => setIds(on ? [...ids, a.id] : ids.filter((id) => id !== a.id))} />}
              />
            ))}
            {accounts.length === 0 && <Row title="Рахунків ще немає" subtitle="Додасте пізніше, ціль можна зберегти й так" wrapSubtitle />}
          </Group>
        )}
        {source === "share" && (
          <Group>
            <NumberRow title="Частка портфеля" unit="%" value={share} onChange={setShare} />
          </Group>
        )}
        {source === "manual" && (
          <Group>
            <NumberRow title="Уже зібрано" unit={currency} value={saved} onChange={setSaved} />
          </Group>
        )}
        {source === "cash" && <Footnote>Рахуватимемо гроші на рахунках, які ви враховуєте у «Вільних грошах».</Footnote>}
      </Section>
    </Sheet>
  );
}
