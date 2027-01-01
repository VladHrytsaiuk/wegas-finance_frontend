import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";

import { askDeletionApi, keepAccountApi, type UserProfile } from "../../../services/apiUsers";
import { Footnote, RowInput } from "../../../mobile/ui/Field";
import { Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { deletionDay, errorText } from "./family";

// Видалення свого акаунта: 30 днів усе працює, як раніше, і можна передумати.

/** Рядок «акаунт буде видалено» з кнопкою передумати; без призначеної дати нічого не малює. */
export function DeletionNotice({ me }: { me?: UserProfile }) {
  const queryClient = useQueryClient();
  const keep = useMutation({
    mutationFn: keepAccountApi,
    onSuccess: () => {
      toast.success("Акаунт лишається");
      queryClient.invalidateQueries({ queryKey: ["me"] });
      queryClient.invalidateQueries({ queryKey: ["users"] });
    },
    onError: (err) => toast.error(errorText(err, "Не вдалося скасувати видалення")),
  });
  if (!me?.delete_at) return null;
  return (
    <Group>
      <Row
        title={`Акаунт буде видалено ${deletionDay(me.delete_at)}`}
        subtitle="До цього дня можна передумати"
        wrapSubtitle
      />
      <Row
        onClick={() => keep.mutate()}
        disabled={keep.isPending}
        title={<span style={{ color: "var(--m-accent)" }}>Лишити акаунт</span>}
        trailing={keep.isPending ? <Meta>…</Meta> : undefined}
      />
    </Group>
  );
}

export function DeleteAccountSheet({ inFamily, onClose }: { inFamily: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [password, setPassword] = useState("");
  const ask = useMutation({
    mutationFn: askDeletionApi,
    onSuccess: (at) => {
      toast.success(`Акаунт буде видалено ${deletionDay(at)}`);
      queryClient.invalidateQueries({ queryKey: ["me"] });
      queryClient.invalidateQueries({ queryKey: ["users"] });
      onClose();
    },
    onError: (err) => toast.error(errorText(err, "Не вдалося видалити акаунт")),
  });

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title="Видалити акаунт"
      footer={
        <PrimaryButton
          type="button"
          disabled={!password || ask.isPending}
          onClick={() => ask.mutate(password)}
        >
          {ask.isPending ? "Зачекайте…" : "Видалити через 30 днів"}
        </PrimaryButton>
      }
    >
      <Section>
        <Group>
          <Row
            title="Пароль"
            trailing={
              <RowInput
                type="password"
                aria-label="Ваш пароль"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            }
          />
        </Group>
        <Footnote>
          30 днів усе працюватиме, як раніше, і ви зможете передумати. Потім ваші рахунки з усіма операціями, цілі,
          активи, чеки, фото й інвестиції зітруться назавжди.
          {inFamily && " У родини лишаться сімейні ліміти й чужі рахунки з усім, що ви на них записали."}
        </Footnote>
        <Footnote>Якщо дані потрібні, спершу збережіть їх: «Налаштування» → «Експорт і резервна копія».</Footnote>
      </Section>
    </Sheet>
  );
}
