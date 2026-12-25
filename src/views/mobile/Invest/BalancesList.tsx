import { useState } from "react";
import { HiCheckCircle } from "react-icons/hi2";

import type { InvestReconcile } from "../../../services/apiInvest";
import { Footnote } from "../../../mobile/ui/Field";
import { Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { toNum } from "./decimal";
import { CurrencyPick, NumberRow } from "./fields";
import { exact, quantity } from "./format";

// Звірка: скільки каже брокер чи біржа і скільки вийшло в нас. Різницю закриває
// одна операція, яку людина підтверджує сама.

interface Props {
  title: string;
  note?: string;
  items: InvestReconcile[];
  busy: boolean;
  onAlign?: (balance: InvestReconcile, amount: string, currency: string) => void;
}

const show = (b: InvestReconcile, value: string) => (b.cash ? exact(value, b.unit) : quantity(value, b.unit));

export function BalancesList({ title, note, items, busy, onAlign }: Props) {
  const [fixing, setFixing] = useState<InvestReconcile | null>(null);
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("USD");
  // Чого в джерелі немає зовсім, те вирівняти нічим: там лише видно різницю.
  const canFix = (b: InvestReconcile) => !!onAlign && !b.ok && b.index >= 0;
  const missingOurs = !!fixing && Number(fixing.diff) > 0;

  return (
    <Section title={title}>
      <Group>
        {items.map((b) => (
          <Row
            key={`${b.index}:${b.name}`}
            onClick={canFix(b) ? () => setFixing(b) : undefined}
            title={b.name}
            subtitle={b.ok ? undefined : `Там ${show(b, b.theirs)}, у нас ${show(b, b.ours)}`}
            wrapSubtitle
            trailing={
              b.ok ? (
                <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <Meta>{show(b, b.theirs)}</Meta>
                  <HiCheckCircle size={18} color="var(--m-accent)" aria-label="Збігається" />
                </span>
              ) : (
                <Meta style={{ color: canFix(b) ? "var(--m-accent)" : "var(--m-warn)" }}>{canFix(b) ? "Вирівняти" : show(b, b.diff)}</Meta>
              )
            }
          />
        ))}
      </Group>
      {note && <Footnote>{note}</Footnote>}
      <Sheet
        open={!!fixing}
        onOpenChange={(open) => !open && setFixing(null)}
        title="Вирівняти залишок"
        footer={
          <PrimaryButton
            type="button"
            disabled={busy}
            onClick={() => {
              onAlign?.(fixing!, toNum(amount) || "0", currency);
              setFixing(null);
              setAmount("");
            }}
          >
            Записати різницю
          </PrimaryButton>
        }
      >
        {fixing && (
          <Section>
            <Group>
              <Row title={fixing.name} trailing={<Meta>{show(fixing, fixing.diff.replace("-", ""))}</Meta>} />
              {missingOurs && !fixing.cash && <NumberRow title="Скільки це коштувало" value={amount} onChange={setAmount} after={<CurrencyPick label="Валюта" value={currency} onChange={setCurrency} />} />}
            </Group>
            <Footnote>
              {missingOurs
                ? "У нас менше, ніж там. Додамо цю різницю як те, що ви вже мали раніше. Якщо не знаєте, скільки заплатили, залиште порожнім."
                : "У нас більше, ніж там. Запишемо, що різницю списано: наприклад, це була комісія."}
            </Footnote>
          </Section>
        )}
      </Sheet>
    </Section>
  );
}
