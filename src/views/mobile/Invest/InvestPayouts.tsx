import { useState } from "react";

import type { InvestPayout } from "../../../services/apiInvest";
import { useIsMobile } from "../../../hooks/useIsMobile";
import { Empty } from "../../../mobile/ui/Empty";
import { Footnote } from "../../../mobile/ui/Field";
import { Group, Meta, Section } from "../../../mobile/ui/Group";
import { MoneyText } from "../../../mobile/ui/Page";
import { Legend } from "../Statistics/parts";
import { DataState } from "./DataState";
import { MonthsChart } from "./charts";
import { ConfirmPayoutSheet } from "./ConfirmPayoutSheet";
import { inMonth, isZero, money, monthText } from "./format";
import { InvestScreen } from "./layout";
import { Big, CurrencySwitch, Label, Lead, Stack } from "./parts";
import { Month, PayoutRow } from "./rows";
import { useCalendar } from "./useInvest";
import { useAmountsHidden } from "../../../utils/privacy";

// Календар виплат: коли й скільки прийде за рік уперед, і що з минулого ще треба
// підтвердити. Повернення вкладеного — окремо, бо це не заробіток.

export default function InvestPayouts() {
  useAmountsHidden();
  const isMobile = useIsMobile();
  const { data, ...query } = useCalendar();
  const [payout, setPayout] = useState<InvestPayout | null>(null);

  if (!data) {
    return (
      <InvestScreen title="Виплати">
        <DataState query={query} />
      </InvestScreen>
    );
  }
  const { currency } = data;
  const show = (value: string | number) => money(value, currency);
  const overdue = data.items.filter((p) => p.status === "overdue");
  const ahead = data.items.filter((p) => p.status === "expected" || p.status === "forecast");
  const received = data.items.filter((p) => p.status === "received");
  const months = [...new Set(ahead.map((p) => p.date.slice(0, 7)))];
  const total = data.months.reduce((sum, m) => sum + Number(m.income) + Number(m.forecast), 0);
  const forecast = data.months.reduce((sum, m) => sum + Number(m.forecast), 0);
  const bars = data.months.map((m) => ({ month: m.month, sure: Number(m.income), maybe: Number(m.forecast) }));

  if (data.items.length === 0) {
    return (
      <InvestScreen title="Виплати">
        <Empty pose="investytsii" title="Виплат ще немає">Тут зʼявляться купони, дивіденди, відсотки й погашення, щойно в портфелі буде облігація, депозит чи акція з дивідендами.</Empty>
      </InvestScreen>
    );
  }

  const best = bars.reduce((a, b) => (b.sure + b.maybe > a.sure + a.maybe ? b : a), bars[0]);
  const legend = forecast > 0 && (
    <Legend>
      <span>
        <i style={{ color: "var(--m-chart-income)" }} />
        За графіком
      </span>
      <span>
        <i style={{ color: "var(--m-chart-income)", opacity: 0.4 }} />
        Орієнтовно, як торік
      </span>
    </Legend>
  );

  const overdueBlock = overdue.length > 0 && (
    <Section key="overdue" title="Ці вже прийшли?" action={<Meta>{overdue.length}</Meta>}>
      <Group>
        {overdue.map((p) => (
          <PayoutRow key={p.id} payout={p} onConfirm={setPayout} />
        ))}
      </Group>
      <Footnote>Натисніть виплату, щоб записати її отриманою. Поки не підтверджено, у прибутку її немає.</Footnote>
    </Section>
  );
  const receivedBlock = received.length > 0 && (
    <Section key="received" title="Нещодавно отримані">
      <Group>
        {received
          .slice(-6)
          .reverse()
          .map((p) => (
            <PayoutRow key={p.id} payout={p} />
          ))}
      </Group>
    </Section>
  );
  const list = months.length > 0 && (
    <Stack key="months" $gap={24}>
      {months.map((month) => (
        <Month key={month} title={monthText(month)}>
          <Group>
            {ahead
              .filter((p) => p.date.startsWith(month))
              .map((p) => (
                <PayoutRow key={p.id} payout={p} dated />
              ))}
          </Group>
        </Month>
      ))}
    </Stack>
  );

  return (
    <InvestScreen title="Виплати" trailing={<CurrencySwitch />} side={[overdueBlock, receivedBlock]} below={[list]}>
      <Stack $gap={18}>
        <div>
          <Label>Дохід за наступні 12 місяців</Label>
          <Big>
            <MoneyText value={show(total)} />
          </Big>
        </div>
        {!isZero(data.back) && (
          <Lead>
            Ще <strong>{show(data.back)}</strong> повернеться, коли закінчаться облігації та депозити. Це ваші ж гроші, тож у дохід їх не рахуємо.
          </Lead>
        )}
        {total > 0 && (
          <div>
            {!isMobile && legend}
            <MonthsChart data={bars} money={show} height={isMobile ? 180 : 230} idle={legend || (best && `Найбільше прийде ${inMonth(`${best.month}-01`)}: ${show(best.sure)}`)} />
          </div>
        )}
      </Stack>
      {payout && <ConfirmPayoutSheet payout={payout} onClose={() => setPayout(null)} />}
    </InvestScreen>
  );
}
