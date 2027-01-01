import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { HiCheck } from "react-icons/hi2";

import { getAccountsApi } from "../../../services/apiAccounts";
import { getFinanceCandidatesApi } from "../../../services/apiInvest";
import { AccountTile } from "../../../mobile/accountTile";
import { AccountGroups } from "../../../mobile/ui/AccountGroups";
import { Footnote } from "../../../mobile/ui/Field";
import { Amount, Group, Row, Section } from "../../../mobile/ui/Group";
import { ActivityIndicator } from "../../../mobile/ui/Loader";
import { Sheet } from "../../../mobile/ui/Sheet";
import { formatMoney } from "../../../utils/helpers";
import { shortDay } from "./format";
import { candidateChoice, type FinanceChoice } from "./operationForm";

// Звідки пішли чи куди прийшли гроші. Операцію, яку вже приніс банк, просто
// позначаємо переказом; для готівки створюємо переказ самі. Купон, дивіденди й
// відсотки (earning) — справжній дохід, ним вони в бюджеті й лишаються.

export interface CardMove {
  direction: "in" | "out";
  date: string;
  currency: string;
  amount: string;
  /** Виплата, а не повернення вкладених грошей. */
  earning?: boolean;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useCardCandidates = (move: CardMove, enabled: boolean) =>
  useQuery({
    queryKey: ["invest", "candidates", move.direction, move.date, move.currency, move.amount],
    queryFn: () => getFinanceCandidatesApi(move),
    enabled: enabled && !!move.date && !!move.amount,
    staleTime: 30_000,
  });

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  move: CardMove;
  value: FinanceChoice | null;
  onPick: (choice: FinanceChoice | null) => void;
  /** Прибрати зв'язок можна не всюди: у формі — так, в окремій дії — ні. */
  allowNone?: boolean;
}

export function CardPicker({ open, onOpenChange, move, value, onPick, allowNone = true }: Props) {
  const { data: candidates = [], isLoading } = useCardCandidates(move, open);
  const { data: accounts = [] } = useQuery({ queryKey: ["accounts"], queryFn: getAccountsApi, enabled: open });
  const byHand = accounts.filter((a) => !a.is_synced && !a.is_archived && !a.is_group && !a.closed);
  const byId = new Map(accounts.map((a) => [a.id, a]));
  const exactOnes = candidates.filter((c) => c.exact);
  const others = candidates.filter((c) => !c.exact).slice(0, 15);
  const out = move.direction === "out";
  const earning = !!move.earning;
  const pick = (choice: FinanceChoice | null) => {
    onPick(choice);
    onOpenChange(false);
  };
  const check = <HiCheck size={20} color="var(--m-accent)" aria-label="Обрано" />;
  const row = (c: (typeof candidates)[number]) => (
    <Row
      key={c.id}
      onClick={() => pick(candidateChoice(c))}
      leading={byId.get(c.account_id) && <AccountTile account={byId.get(c.account_id)!} size={30} />}
      title={c.note || (out ? "Списання" : "Надходження")}
      subtitle={`${shortDay(format(c.date, "yyyy-MM-dd"))}, ${c.account_name}`}
      trailing={value?.tx_id === c.id ? check : <Amount>{formatMoney(Math.abs(c.amount), c.currency, "uk", c.amount % 100 !== 0)}</Amount>}
    />
  );

  return (
    <Sheet nested open={open} onOpenChange={onOpenChange} title={out ? "Звідки гроші" : "Куди прийшли гроші"}>
      <Footnote style={{ margin: 0 }}>
        {earning
          ? "Виплата лишиться в бюджеті доходом і матиме посилання на інвестицію."
          : `Обрана операція стане переказом в інвестиції, а не ${out ? "витратою" : "доходом"}: у бюджеті вона більше не рахуватиметься.`}
      </Footnote>
      {!move.amount && <Footnote style={{ margin: 0 }}>Введіть суму, і тут зʼявляться схожі операції з карток.</Footnote>}
      {isLoading && <ActivityIndicator label="Шукаємо схожі операції" />}
      {exactOnes.length > 0 && (
        <Section caption="Така сама сума">
          <Group>{exactOnes.map(row)}</Group>
        </Section>
      )}
      {byHand.length > 0 && (
        <Section caption="Рахунки, які ведете самі">
          <AccountGroups
            accounts={byHand}
            row={(a) => (
              <Row
                key={a.id}
                onClick={() => pick({ account_id: a.id, label: a.name, currency: a.currency })}
                leading={<AccountTile account={a} size={30} />}
                title={a.name}
                subtitle={earning ? "Дохід додамо самі" : "Переказ додамо самі"}
                trailing={value?.account_id === a.id ? check : undefined}
              />
            )}
          />
        </Section>
      )}
      {others.length > 0 && (
        <Section caption="Інші операції поруч із датою">
          <Group>{others.map(row)}</Group>
        </Section>
      )}
      {allowNone && (
        <Group>
          <Row onClick={() => pick(null)} title="Не з рахунків у бюджеті" trailing={value ? undefined : check} />
        </Group>
      )}
    </Sheet>
  );
}
