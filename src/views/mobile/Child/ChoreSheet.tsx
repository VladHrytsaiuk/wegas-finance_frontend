import { useState } from "react";

import { useChildMoneyAction } from "../../../hooks/useChildMoney";
import { moneyInput, parseMinor } from "../../../mobile/decimal";
import { numberField } from "../../../mobile/numberField";
import { ConfirmSheet } from "../../../mobile/ui/ConfirmSheet";
import { RowInput } from "../../../mobile/ui/Field";
import { Group, Meta, Row } from "../../../mobile/ui/Group";
import { Segmented } from "../../../mobile/ui/Segmented";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { deleteChoreApi, saveChoreApi, type Chore, type ChoreRepeat } from "../../../services/apiChildMoney";
import type { UserProfile } from "../../../services/apiUsers";
import { CHORE_REPEATS } from "./chores";

/** Справа з винагородою: що зробити, скільки за це й чия вона. */
export function ChoreSheet({ childList, chore, onClose }: { childList: UserProfile[]; chore?: Chore; onClose: () => void }) {
  const [title, setTitle] = useState(chore?.title ?? "");
  const [amount, setAmount] = useState(chore ? moneyInput(chore.amount) : "");
  const [repeat, setRepeat] = useState<ChoreRepeat>(chore?.repeat ?? "");
  const [childId, setChildId] = useState(chore?.user_id ?? childList[0]?.id ?? "");
  const [picking, setPicking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const save = useChildMoneyAction(chore ? "Справу змінено" : "Справу додано", onClose);
  const remove = useChildMoneyAction("Справу видалено", onClose);
  const busy = save.isPending || remove.isPending;
  const minor = parseMinor(amount);
  const many = childList.length > 1;

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={chore ? "Справа" : "Нова справа"}
      footer={
        <PrimaryButton
          type="button"
          disabled={busy || !title.trim() || minor <= 0 || !childId}
          onClick={() => save.mutate(() => saveChoreApi({ child_id: childId, title: title.trim(), amount: minor, repeat }, chore?.id))}
        >
          {save.isPending ? "Збереження…" : "Зберегти"}
        </PrimaryButton>
      }
    >
      <Segmented label="Як часто" value={repeat} onChange={(value) => setRepeat(value as ChoreRepeat)} options={CHORE_REPEATS} />
      <Group>
        <Row
          title="Що зробити"
          trailing={<RowInput type="text" name="chore-title" autoComplete="off" maxLength={120} aria-label="Що зробити" placeholder="Винести сміття" value={title} onChange={(e) => setTitle(e.target.value)} />}
        />
        <Row
          title={chore ? `Винагорода, ${chore.currency}` : "Винагорода"}
          trailing={<RowInput type="text" name="chore-amount" autoComplete="off" inputMode="decimal" aria-label="Винагорода" placeholder="0" {...numberField(amount, setAmount)} />}
        />
        <Row
          onClick={many ? () => setPicking(true) : undefined}
          title="Для кого"
          trailing={<Meta>{childList.find((c) => c.id === childId)?.name}</Meta>}
          chevron={many}
        />
      </Group>
      {chore && (
        <Group>
          <Row onClick={busy ? undefined : () => setDeleting(true)} title={<span style={{ color: "var(--m-danger)" }}>Видалити справу</span>} />
        </Group>
      )}
      <ConfirmSheet
        open={picking}
        onOpenChange={setPicking}
        message="Для кого справа"
        actions={childList.map((c) => ({ label: c.id === childId ? `✓ ${c.name}` : c.name, onSelect: () => setChildId(c.id) }))}
      />
      <ConfirmSheet
        open={deleting}
        onOpenChange={setDeleting}
        message="Видані гроші залишаться."
        actions={[{ label: "Видалити справу", destructive: true, onSelect: () => chore && remove.mutate(() => deleteChoreApi(chore.id)) }]}
      />
    </Sheet>
  );
}
