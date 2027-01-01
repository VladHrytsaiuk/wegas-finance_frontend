import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { useSettings } from "../../../context/SettingsContext";
import { useChildMoneyAction } from "../../../hooks/useChildMoney";
import { useUserRole } from "../../../hooks/useUserRole";
import { parseMinor } from "../../../mobile/decimal";
import { numberField } from "../../../mobile/numberField";
import { RowInput } from "../../../mobile/ui/Field";
import { Group, Row } from "../../../mobile/ui/Group";
import { AccountValue } from "../../../mobile/ui/PickedValue";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { getAccountsApi } from "../../../services/apiAccounts";
import { askMoneyApi } from "../../../services/apiChildMoney";
import { AccountPicker } from "../AddSheet/Pickers";

export function AskMoneySheet({ onClose }: { onClose: () => void }) {
  const { language } = useSettings();
  const { user } = useUserRole();
  const { data = [] } = useQuery({ queryKey: ["accounts"], queryFn: getAccountsApi });
  const accounts = data.filter((a) => !a.is_group && !a.is_archived && a.user_id === user?.id);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [picked, setPicked] = useState("");
  const [picking, setPicking] = useState(false);
  const account = accounts.find((a) => a.id === picked) ?? accounts[0];
  const ask = useChildMoneyAction("Прохання надіслано", onClose);
  const minor = parseMinor(amount);

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title="Попросити гроші"
      footer={
        <PrimaryButton type="button" disabled={minor <= 0 || ask.isPending} onClick={() => ask.mutate(() => askMoneyApi({ amount: minor, reason: reason.trim(), account_id: account?.id ?? "" }))}>
          {ask.isPending ? "Надсилаємо…" : "Попросити"}
        </PrimaryButton>
      }
    >
      <Group>
        <Row
          title={`Сума, ${account?.currency ?? "UAH"}`}
          trailing={<RowInput type="text" name="ask-amount" autoComplete="off" inputMode="decimal" aria-label="Скільки попросити" placeholder="0" {...numberField(amount, setAmount)} />}
        />
        <Row
          title="На що"
          trailing={<RowInput type="text" name="ask-reason" autoComplete="off" maxLength={120} aria-label="На що гроші" placeholder="Кіно з друзями" value={reason} onChange={(e) => setReason(e.target.value)} />}
        />
        {accounts.length > 1 && <Row onClick={() => setPicking(true)} title="Куди" trailing={<AccountValue account={account} />} chevron />}
      </Group>
      <AccountPicker
        open={picking}
        onOpenChange={setPicking}
        title="Куди"
        accounts={accounts}
        users={user ? [user] : []}
        currentUserId={user?.id}
        value={account?.id ?? ""}
        onSelect={setPicked}
        language={language}
      />
    </Sheet>
  );
}
