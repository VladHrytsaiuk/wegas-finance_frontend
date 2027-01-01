import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";

import { useSettings } from "../../../context/SettingsContext";
import { useChildMoneyAction } from "../../../hooks/useChildMoney";
import { useUserRole } from "../../../hooks/useUserRole";
import { moneyInput, parseMinor } from "../../../mobile/decimal";
import { numberField } from "../../../mobile/numberField";
import { ConfirmSheet } from "../../../mobile/ui/ConfirmSheet";
import { Footnote, RowInput, Switch } from "../../../mobile/ui/Field";
import { Group, Meta, Row } from "../../../mobile/ui/Group";
import { AccountValue } from "../../../mobile/ui/PickedValue";
import { Segmented } from "../../../mobile/ui/Segmented";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { getAccountsApi } from "../../../services/apiAccounts";
import { deletePocketApi, payPocketApi, savePocketApi, type Pocket, type PocketRepeat } from "../../../services/apiChildMoney";
import { getUsersApi, type UserProfile } from "../../../services/apiUsers";
import { formatMoney } from "../../../utils/helpers";
import { AccountPicker } from "../AddSheet/Pickers";
import { nextSaturday, POCKET_REPEATS } from "./pocket";
import { payerAccounts } from "./payer";

/** Кишенькові однієї дитини: скільки, звідки, як часто й чи записувати самому. */
export function PocketSheet({ child, pocket, onClose }: { child: UserProfile; pocket?: Pocket; onClose: () => void }) {
  const { language } = useSettings();
  const { user } = useUserRole();
  const { data: users = [] } = useQuery({ queryKey: ["users"], queryFn: getUsersApi });
  const { data: all = [] } = useQuery({ queryKey: ["accounts"], queryFn: getAccountsApi });
  const own = all.filter((a) => a.user_id === child.id && !a.is_group && !a.is_archived);
  const payers = payerAccounts(all, user?.id, child.id);

  const [amount, setAmount] = useState(pocket ? moneyInput(pocket.amount) : "");
  const [from, setFrom] = useState(pocket?.account_id ?? "");
  const [to, setTo] = useState(pocket?.target_account_id ?? "");
  const [repeat, setRepeat] = useState<PocketRepeat>(pocket?.repeat ?? "week");
  const [date, setDate] = useState(pocket?.next_date ?? format(nextSaturday(), "yyyy-MM-dd"));
  const [auto, setAuto] = useState(pocket?.auto ?? true);
  const [picking, setPicking] = useState<"from" | "to" | null>(null);
  const [stopping, setStopping] = useState(false);

  const target = own.find((a) => a.id === to) ?? own[0];
  const account = payers.find((a) => a.id === from) ?? payers.find((a) => !target || a.currency === target.currency);
  const synced = !!account?.is_synced || !!target?.is_synced;
  const otherMoney = !!account && !!target && account.currency !== target.currency;
  const minor = parseMinor(amount);
  const today = format(new Date(), "yyyy-MM-dd");
  // Не записались самі: віддати можна звідси.
  const due = !!pocket && pocket.next_date <= today && (!pocket.auto || !!pocket.auto_error);

  const save = useChildMoneyAction(pocket ? "Кишенькові змінено" : "Кишенькові налаштовано", onClose);
  const pay = useChildMoneyAction("Кишенькові записано", onClose);
  const stop = useChildMoneyAction("Кишенькових більше не буде", onClose);
  const busy = save.isPending || pay.isPending || stop.isPending;

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Кишенькові: ${child.name}`}
      footer={
        <PrimaryButton
          type="button"
          disabled={busy || minor <= 0 || !account || !date || otherMoney}
          onClick={() => account && save.mutate(() => savePocketApi(child.id, { amount: minor, account_id: account.id, target_account_id: target?.id ?? "", repeat, next_date: date, auto: auto && !synced }))}
        >
          {save.isPending ? "Збереження…" : "Зберегти"}
        </PrimaryButton>
      }
    >
      {due && (
        <div>
          <Group>
            <Row
              onClick={busy ? undefined : () => pay.mutate(() => payPocketApi(child.id, pocket.next_date))}
              title={<span style={{ color: "var(--m-accent)" }}>{`Видано ${formatMoney(pocket.amount, pocket.currency, language, pocket.amount % 100 !== 0)}`}</span>}
            />
          </Group>
          {pocket.auto_error && <Footnote>{pocket.auto_error}</Footnote>}
        </div>
      )}
      <Segmented label="Як часто" value={repeat} onChange={(value) => setRepeat(value as PocketRepeat)} options={POCKET_REPEATS} />
      <div>
        <Group>
          <Row
            title={`Сума, ${account?.currency ?? "UAH"}`}
            trailing={<RowInput type="text" name="pocket-amount" autoComplete="off" inputMode="decimal" aria-label="Сума кишенькових" placeholder="0" {...numberField(amount, setAmount)} />}
          />
          <Row onClick={() => setPicking("from")} title="Звідки" trailing={<AccountValue account={account} empty="Обрати" />} chevron />
          <Row
            onClick={own.length > 1 ? () => setPicking("to") : undefined}
            title="Куди"
            trailing={target ? <AccountValue account={target} /> : <Meta>Новий гаманець</Meta>}
            chevron={own.length > 1}
          />
          <Row title="Наступні" trailing={<RowInput type="date" aria-label="Наступні кишенькові" value={date} onChange={(e) => setDate(e.target.value)} />} />
          {!synced && <Row title="Записувати самому" trailing={<Switch label="Записувати самому" checked={auto} onChange={setAuto} />} />}
        </Group>
        <Footnote>
          {otherMoney
            ? "Валюта рахунків різна. Виберіть рахунок у тій самій валюті."
            : synced
              ? "Операції цього рахунку завантажує банк, тож переказ робите ви. Ми нагадаємо в цей день."
              : auto
                ? "Переказ зʼявиться сам у цей день."
                : "Нагадаємо в цей день, а записати можна одним дотиком."}
        </Footnote>
      </div>
      {pocket && (
        <Group>
          <Row onClick={busy ? undefined : () => setStopping(true)} title={<span style={{ color: "var(--m-danger)" }}>Більше не давати</span>} />
        </Group>
      )}
      <AccountPicker
        open={picking !== null}
        onOpenChange={(open) => !open && setPicking(null)}
        title={picking === "to" ? "Куди" : "Звідки"}
        accounts={picking === "to" ? own : payers}
        users={users}
        currentUserId={user?.id}
        value={(picking === "to" ? target?.id : account?.id) ?? ""}
        onSelect={picking === "to" ? setTo : setFrom}
        language={language}
      />
      <ConfirmSheet
        open={stopping}
        onOpenChange={setStopping}
        message="Розклад буде видалено. Уже видані гроші залишаться."
        actions={[{ label: "Більше не давати", destructive: true, onSelect: () => stop.mutate(() => deletePocketApi(child.id)) }]}
      />
    </Sheet>
  );
}
