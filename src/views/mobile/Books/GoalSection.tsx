import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import styled from "styled-components";

import { useSettings } from "../../../context/SettingsContext";
import { useBookAction, useReadingGoals } from "../../../hooks/useBooks";
import { useUserRole } from "../../../hooks/useUserRole";
import { moneyInput, parseMinor } from "../../../mobile/decimal";
import { numberField } from "../../../mobile/numberField";
import { plural } from "../../../mobile/plural";
import { ConfirmSheet } from "../../../mobile/ui/ConfirmSheet";
import { Footnote, RowInput } from "../../../mobile/ui/Field";
import { Amount, Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { ProgressBar } from "../../../mobile/ui/Page";
import { PrimaryButton, Sheet, SheetTextButton } from "../../../mobile/ui/Sheet";
import { deleteReadingGoalApi, saveReadingGoalApi, type ReadingGoal } from "../../../services/apiBooks";
import { getUsersApi, type UserProfile } from "../../../services/apiUsers";
import { formatMoney } from "../../../utils/helpers";
import { bookDay } from "./books";

const Sub = styled.span`
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 4px;
  white-space: normal;
`;

const REWARD: Record<ReadingGoal["reward"], string> = { "": "", waiting: "винагорода чекає відповіді", given: "винагороду видано", declined: "винагорода: ще не готово" };

const isOver = (goal: ReadingGoal) => (!!goal.to_date && goal.to_date < format(new Date(), "yyyy-MM-dd")) || (goal.read >= goal.books && (!goal.amount || goal.reward === "given"));

function GoalSheet({ people, goal, me, onClose }: { people: UserProfile[]; goal?: ReadingGoal; me: string; onClose: () => void }) {
  const over = !!goal && isOver(goal);
  const [who, setWho] = useState(goal?.user_id ?? people[0]?.id ?? me);
  const [books, setBooks] = useState(goal ? String(goal.books) : "");
  const [until, setUntil] = useState(goal && !over ? goal.to_date : "");
  const [amount, setAmount] = useState(goal?.amount ? moneyInput(goal.amount) : "");
  const [picking, setPicking] = useState(false);
  const save = useBookAction("Ціль збережено", onClose);
  const remove = useBookAction("Ціль прибрано", onClose);
  const person = people.find((p) => p.id === who);
  const forChild = person?.role_id === "child" && who !== me;
  const busy = save.isPending || remove.isPending;
  const many = !goal && people.length > 1;

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={over ? "Нова читацька ціль" : "Читацька ціль"}
      footer={
        <PrimaryButton
          type="button"
          disabled={busy || !(Number(books) > 0)}
          onClick={() => save.mutate(() => saveReadingGoalApi(who, { books: Number(books), to_date: until, amount: forChild ? parseMinor(amount) : 0 }))}
        >
          {save.isPending ? "Збереження…" : "Зберегти"}
        </PrimaryButton>
      }
    >
      <div>
        <Group>
          {people.length > 1 && <Row onClick={many ? () => setPicking(true) : undefined} title="Хто читає" trailing={<Meta>{person?.name}</Meta>} chevron={many} />}
          <Row title="Скільки книжок" trailing={<RowInput type="text" name="goal-books" inputMode="numeric" aria-label="Скільки книжок" placeholder="0" {...numberField(books, setBooks, "whole")} />} />
          <Row
            title="До якого дня"
            trailing={
              until ? (
                <RowInput type="date" name="goal-until" aria-label="До якого дня" min={format(new Date(), "yyyy-MM-dd")} value={until} onChange={(e) => setUntil(e.target.value)} />
              ) : (
                <SheetTextButton type="button" aria-label="Вказати, до якого дня" onClick={() => setUntil(`${new Date().getFullYear()}-12-31`)}>
                  Вказати
                </SheetTextButton>
              )
            }
          />
          {forChild && (
            <Row title="Винагорода" trailing={<RowInput type="text" name="goal-amount" inputMode="decimal" aria-label="Винагорода" placeholder="Необовʼязково" {...numberField(amount, setAmount)} />} />
          )}
        </Group>
        <Footnote>
          {over ? "Попередня ціль завершилась, ця рахуватиме від сьогодні." : "Рахуються книжки, позначені прочитаними від дня, коли ціль поставили."}
          {forChild && " Коли ціль буде досягнуто, ви підтвердите винагороду."}
        </Footnote>
      </div>
      {goal && (
        <Group>
          <Row onClick={busy ? undefined : () => remove.mutate(() => deleteReadingGoalApi(goal.user_id))} title={<span style={{ color: "var(--m-danger)" }}>Прибрати ціль</span>} />
        </Group>
      )}
      <ConfirmSheet
        open={picking}
        onOpenChange={setPicking}
        message="Чия ціль"
        actions={people.map((p) => ({ label: p.id === who ? `✓ ${p.name}` : p.name, onSelect: () => setWho(p.id) }))}
      />
    </Sheet>
  );
}

/** Читацькі цілі: своя, а дорослому ще й дитячі. */
export function GoalSection() {
  const { language } = useSettings();
  const { user, role } = useUserRole();
  const { data: users = [] } = useQuery({ queryKey: ["users"], queryFn: getUsersApi });
  const { data: goals } = useReadingGoals();
  const [opened, setOpened] = useState<ReadingGoal | "new" | null>(null);
  if (!goals || !user) return null;
  const child = role === "child";
  const mine = users.filter((u) => u.id === user.id || (!child && u.role_id === "child"));
  const free = mine.filter((u) => !goals.some((g) => g.user_id === u.id));
  // Дитина не править цілі, за яку дорослий пообіцяв винагороду.
  const canEdit = (goal: ReadingGoal) => mine.some((u) => u.id === goal.user_id) && !(child && goal.amount > 0);

  return (
    <Section title="Читацькі цілі">
      <Group>
        {goals.map((goal) => (
          <Row
            key={goal.user_id}
            onClick={canEdit(goal) ? () => setOpened(goal) : undefined}
            title={goal.user_id === user.id ? "Моя" : (users.find((u) => u.id === goal.user_id)?.name ?? "Ціль")}
            subtitle={
              <Sub>
                <ProgressBar pct={Math.min(100, (goal.read / goal.books) * 100)} />
                <span>{[`${goal.read} з ${goal.books} ${plural(goal.books, "книжки", "книжок", "книжок")}`, goal.to_date && `до ${bookDay(goal.to_date)}`, REWARD[goal.reward]].filter(Boolean).join(", ")}</span>
              </Sub>
            }
            trailing={goal.amount > 0 && <Amount>{formatMoney(goal.amount, goal.currency, language, goal.amount % 100 !== 0)}</Amount>}
            chevron={canEdit(goal)}
          />
        ))}
        {free.length > 0 && <Row onClick={() => setOpened("new")} title={<span style={{ color: "var(--m-accent)" }}>Поставити ціль</span>} />}
      </Group>
      {opened && <GoalSheet people={opened === "new" ? free : mine} goal={opened === "new" ? undefined : opened} me={user.id} onClose={() => setOpened(null)} />}
    </Section>
  );
}
