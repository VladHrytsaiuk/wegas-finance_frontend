import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { useSettings } from "../../../context/SettingsContext";
import { useChildMoneyAction } from "../../../hooks/useChildMoney";
import { useUserRole } from "../../../hooks/useUserRole";
import { moneyInput, parseMinor } from "../../../mobile/decimal";
import { numberField } from "../../../mobile/numberField";
import { Footnote, RowInput } from "../../../mobile/ui/Field";
import { Group, Row } from "../../../mobile/ui/Group";
import { AccountValue } from "../../../mobile/ui/PickedValue";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { getAccountsApi } from "../../../services/apiAccounts";
import { declineMoneyApi, giveMoneyApi, type MoneyRequest } from "../../../services/apiChildMoney";
import { getUsersApi } from "../../../services/apiUsers";
import { formatMoney } from "../../../utils/helpers";
import { AccountPicker } from "../AddSheet/Pickers";
import { payerAccounts } from "./payer";

/** Дорослий відповідає дитині: дати (можна менше) або цього разу ні. */
export function AnswerMoneySheet({ request, onClose }: { request: MoneyRequest; onClose: () => void }) {
  const { language } = useSettings();
  const { user } = useUserRole();
  const { data: users = [] } = useQuery({ queryKey: ["users"], queryFn: getUsersApi });
  const { data: all = [] } = useQuery({ queryKey: ["accounts"], queryFn: getAccountsApi });
  const accounts = payerAccounts(all, user?.id, request.user_id, request.currency);
  const [amount, setAmount] = useState(moneyInput(request.amount));
  const [answer, setAnswer] = useState("");
  const [picked, setPicked] = useState("");
  const [picking, setPicking] = useState(false);
  const account = accounts.find((a) => a.id === picked) ?? accounts[0];
  const give = useChildMoneyAction("Гроші передано", onClose);
  const decline = useChildMoneyAction("Відповідь надіслано", onClose);
  const goal = !!request.reading_goal_id;
  const chore = goal || !!request.chore_id;
  const busy = give.isPending || decline.isPending;
  const minor = parseMinor(amount);
  const name = users.find((u) => u.id === request.user_id)?.name ?? "Дитина";
  const money = (value: number) => formatMoney(value, request.currency, language, value % 100 !== 0);

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={chore ? `${name}: ${goal ? "ціль досягнуто" : "справу зроблено"}` : `${name} просить ${money(request.amount)}`}
      footer={
        <PrimaryButton
          type="button"
          disabled={busy || minor <= 0 || !account}
          onClick={() => account && give.mutate(() => giveMoneyApi(request.id, { account_id: account.id, amount: minor, answer: answer.trim() }))}
        >
          {give.isPending ? "Записуємо…" : minor > 0 ? `Дати ${money(minor)}` : "Дати"}
        </PrimaryButton>
      }
    >
      <div>
        <Group>
          {request.reason && <Row title={goal ? "За що" : chore ? "Справа" : "На що"} trailing={<span>{request.reason}</span>} />}
          <Row
            title={`Дати, ${request.currency}`}
            trailing={<RowInput type="text" name="give-amount" autoComplete="off" inputMode="decimal" aria-label="Скільки дати" {...numberField(amount, setAmount)} />}
          />
          <Row onClick={accounts.length > 1 ? () => setPicking(true) : undefined} title="Звідки" trailing={<AccountValue account={account} empty="Немає рахунку в цій валюті" />} chevron={accounts.length > 1} />
          <Row
            title="Відповідь"
            trailing={<RowInput type="text" name="give-answer" autoComplete="off" maxLength={120} aria-label="Відповідь дитині" placeholder="Необовʼязково" value={answer} onChange={(e) => setAnswer(e.target.value)} />}
          />
        </Group>
        {account?.is_synced && <Footnote>Операції цього рахунку завантажує банк, тож переказ зробіть у банку. Тут гроші зʼявляться на рахунку дитини.</Footnote>}
      </div>
      <Group>
        <Row onClick={busy ? undefined : () => decline.mutate(() => declineMoneyApi(request.id, answer.trim()))} title={<span style={{ color: "var(--m-danger)" }}>{chore ? "Ще не готово" : "Цього разу ні"}</span>} />
      </Group>
      <AccountPicker open={picking} onOpenChange={setPicking} title="Звідки" accounts={accounts} users={users} currentUserId={user?.id} value={account?.id ?? ""} onSelect={setPicked} language={language} />
    </Sheet>
  );
}
