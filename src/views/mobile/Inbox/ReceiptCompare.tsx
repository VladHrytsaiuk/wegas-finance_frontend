import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { uk } from "date-fns/locale";
import { HiCheck } from "react-icons/hi2";
import styled from "styled-components";

import { desk } from "../../../desktop/pane";
import { AccountTile } from "../../../mobile/accountTile";
import { plural } from "../../../mobile/plural";
import { Group, Row } from "../../../mobile/ui/Group";
import { ActionButton } from "../../../mobile/ui/Page";
import { Bone } from "../../../mobile/ui/Skeleton";
import { getAccountsApi } from "../../../services/apiAccounts";
import type { InboxEntry } from "../../../services/apiInbox";
import { getTransactionApi } from "../../../services/apiTransactions";
import type { Transaction } from "../../../types";
import { formatMoney } from "../../../utils/helpers";
import { receiptTitle } from "./inboxLabels";
import { accountDigits, apart, HOUR, maskDigits } from "./receiptMatch";

// Чек і операція поруч: людина сама бачить, що збіглось, а що ні, і лише тоді звʼязує.

const Card = styled.section`
  display: flex;
  flex-direction: column;
  border-radius: var(--m-radius-card);
  background: var(--m-card);
  padding: 16px;

  ${desk} {
    max-width: 520px;
    box-sizing: border-box;
    border: 1px solid var(--m-separator);
    border-radius: 16px;
  }
`;

const Table = styled.table`
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  margin-bottom: 16px;
  font-size: 15px;
  line-height: 1.35;

  th,
  td {
    padding: 0;
    text-align: left;
    vertical-align: top;
    font-weight: 500;
    overflow-wrap: anywhere;
  }

  th:not(:last-child),
  td:not(:last-child) {
    padding-right: 12px;
  }

  thead th {
    font-size: 17px;
    font-weight: 650;
  }

  /* Назва рядка займає всю ширину: на вузькому телефоні третьої колонки не вмістити. */
  tbody th {
    padding: 12px 0 2px;
    font-size: 13px;
    font-weight: 400;
    color: var(--m-label-2);
  }
`;

const Head = styled.span`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
`;

const Verdict = styled.span<{ $ok: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 3px;
  flex-shrink: 0;
  font-weight: 600;
  color: ${(p) => (p.$ok ? "var(--m-accent)" : "var(--m-warn)")};
`;

const AccountName = styled.span`
  display: flex;
  align-items: center;
  gap: 6px;
`;

const Under = styled.span`
  display: block;
  font-size: 14px;
  color: var(--m-label-2);
`;

const Warning = styled.p`
  margin: 0 0 12px;
  font-size: 14px;
  line-height: 1.4;
  color: var(--m-label-2);
`;

const Buttons = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  --group-margin: 0 -16px -10px;
  --group-bg: transparent;
`;

const goodsText = (n: number) => (n ? `${n} ${plural(n, "товар", "товари", "товарів")}` : "Немає");

function Line({ title, verdict, receipt, operation }: { title: string; verdict?: { ok: boolean; text: string }; receipt: ReactNode; operation: ReactNode }) {
  return (
    <>
      <tr>
        <th scope="rowgroup" colSpan={2}>
          <Head>
            {title}
            {verdict && (
              <Verdict $ok={verdict.ok}>
                {verdict.ok && <HiCheck size={14} aria-hidden="true" />}
                {verdict.text}
              </Verdict>
            )}
          </Head>
        </th>
      </tr>
      <tr>
        <td>{receipt}</td>
        <td>{operation}</td>
      </tr>
    </>
  );
}

interface Props {
  entry: InboxEntry;
  transactionId: string;
  language: string;
  busy: boolean;
  onLink: () => void;
}

export function ReceiptCompare({ entry, transactionId, language, busy, onLink }: Props) {
  const { data: tx, isError } = useQuery({
    queryKey: ["transaction", transactionId],
    queryFn: () => getTransactionApi(transactionId) as Promise<Transaction>,
  });
  const { data: accounts = [] } = useQuery({ queryKey: ["accounts"], queryFn: getAccountsApi });

  const source = entry.receipt_source;
  const total = entry.total ?? source?.total ?? 0;
  const at = entry.occurred_at ?? source?.receipt_date ?? null;
  const digits = maskDigits(source?.payment_mask);
  const account = accounts.find((a) => a.id === tx?.account_id);
  const known = accountDigits(account);
  const sameCard = digits.length === 4 && known.includes(digits);
  const goods = source?.items?.length ?? 0;
  const own = tx?.items?.length ?? 0;
  const day = (ms: number) => format(new Date(ms), "d MMM, HH:mm", { locale: uk });
  const wait = <Bone $w={96} $h={14} />;

  return (
    <Card aria-label="Порівняння чека з операцією">
      <Table>
        <thead>
          <tr>
            <th scope="col">Чек</th>
            <th scope="col">Операція</th>
          </tr>
        </thead>
        <tbody>
          <Line title="Де" receipt={receiptTitle(entry)} operation={tx ? tx.counterparty?.name || tx.note || "Без назви" : wait} />
          <Line
            title="Сума"
            verdict={tx && (tx.amount === total ? { ok: true, text: "однакова" } : { ok: false, text: "різна" })}
            receipt={formatMoney(total, entry.currency || "UAH", language)}
            operation={tx ? formatMoney(tx.amount, tx.currency || entry.currency || "UAH", language) : wait}
          />
          <Line
            title="Коли"
            verdict={tx && at ? { ok: Math.abs(tx.date - at) <= 2 * HOUR, text: apart(tx.date, at) } : undefined}
            receipt={at ? day(at) : "Не вказано"}
            operation={tx ? day(tx.date) : wait}
          />
          <Line
            title="Картка"
            verdict={tx && digits.length === 4 && known.length > 0 ? { ok: sameCard, text: sameCard ? "та сама" : "інші цифри" } : undefined}
            receipt={digits.length === 4 ? `•••• ${digits}` : "Не вказано"}
            operation={
              !tx ? (
                wait
              ) : account ? (
                <>
                  <AccountName>
                    <AccountTile account={account} size={22} />
                    <span>{account.name}</span>
                  </AccountName>
                  {known.length > 0 && <Under>•••• {sameCard ? digits : known.join(", ")}</Under>}
                </>
              ) : (
                "Невідомий рахунок"
              )
            }
          />
          {(goods > 0 || own > 0) && <Line title="Товари" receipt={goodsText(goods)} operation={tx ? goodsText(own) : wait} />}
        </tbody>
      </Table>
      {goods > 0 && own > 0 && <Warning>Товари з чека замінять записані.</Warning>}
      {isError && <Warning>Не вдалося відкрити операцію. Перевірте звʼязок.</Warning>}
      <Buttons>
        <ActionButton $primary disabled={!tx || busy} onClick={onLink}>
          {busy ? "Звʼязуємо…" : "Звʼязати чек"}
        </ActionButton>
        <Group>
          <Row to={`/transactions/${transactionId}`} title="Відкрити операцію" chevron />
        </Group>
      </Buttons>
    </Card>
  );
}
