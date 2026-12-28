import { useQuery } from "@tanstack/react-query";
import { endOfDay, format, startOfDay } from "date-fns";
import { uk } from "date-fns/locale";

import { AccountTile } from "../../../mobile/accountTile";
import { Footnote } from "../../../mobile/ui/Field";
import { Amount, Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { SkeletonRows } from "../../../mobile/ui/Skeleton";
import type { Account } from "../../../services/apiAccounts";
import { getTransactionsApi } from "../../../services/apiTransactions";
import type { Transaction } from "../../../types";
import { formatMoney } from "../../../utils/helpers";
import { balanceText } from "../../../utils/privacy";
import { accountDigits } from "./receiptMatch";

// Чи цим рахунком платили: цифри карток поруч і що того дня на ньому було.

interface Props {
  account: Account | null;
  digits: string;
  /** Коли видали чек. */
  at: number | null;
  language: string;
  busy: boolean;
  onOpenChange: (open: boolean) => void;
  onChoose: (id: string) => void;
}

export function AccountPeek({ account, digits, at, language, busy, onOpenChange, onChoose }: Props) {
  const from = at ? startOfDay(at).getTime() : 0;
  const { data, isLoading } = useQuery({
    queryKey: ["transactions", "receipt-day", account?.id, from],
    queryFn: () =>
      getTransactionsApi({ account_id: account!.id, date_from: from, date_to: endOfDay(from).getTime(), limit: 10 }) as Promise<{ data: Transaction[] }>,
    enabled: !!account && !!at,
  });
  const operations = data?.data ?? [];
  const known = accountDigits(account ?? undefined);

  return (
    <Sheet
      open={!!account}
      onOpenChange={onOpenChange}
      title="Платили звідси?"
      footer={
        <PrimaryButton type="button" disabled={busy} onClick={() => account && onChoose(account.id)}>
          Так, із цього рахунку
        </PrimaryButton>
      }
    >
      {account && (
        <>
          <Group>
            <Row
              to={`/accounts/${account.id}`}
              leading={<AccountTile account={account} />}
              title={account.name}
              subtitle="Відкрити рахунок"
              trailing={<Meta>{balanceText(formatMoney(account.balance, account.currency, language))}</Meta>}
              chevron
            />
            <Row title="Картка на чеку" trailing={<Meta>{digits ? `•••• ${digits}` : "Не вказано"}</Meta>} />
            <Row title="Картки рахунку" trailing={<Meta>{known.length ? known.map((d) => `•••• ${d}`).join(", ") : "Не вказано"}</Meta>} />
          </Group>
          {at && (
            <Section title={`Операції за ${format(at, "d MMMM", { locale: uk })}`}>
              {isLoading ? (
                <SkeletonRows count={2} />
              ) : operations.length === 0 ? (
                <Footnote>Того дня на цьому рахунку операцій немає.</Footnote>
              ) : (
                <Group>
                  {operations.map((tx) => (
                    <Row
                      key={tx.id}
                      to={`/transactions/${tx.id}`}
                      title={tx.counterparty?.name || tx.note || "Операція"}
                      subtitle={format(tx.date, "HH:mm")}
                      trailing={<Amount $tone={tx.type === "income" ? "income" : "default"}>{formatMoney(tx.amount, tx.currency || account.currency, language)}</Amount>}
                      chevron
                    />
                  ))}
                </Group>
              )}
            </Section>
          )}
        </>
      )}
    </Sheet>
  );
}
