import { useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { usePageTitle } from "../../../hooks/usePageTitle";
import { useTrusted, useTrustedAction } from "../../../hooks/useTrusted";
import { useUserRole } from "../../../hooks/useUserRole";
import { ConfirmSheet } from "../../../mobile/ui/ConfirmSheet";
import { Empty } from "../../../mobile/ui/Empty";
import { Footnote } from "../../../mobile/ui/Field";
import { Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { ScreenState } from "../../../mobile/ui/Loader";
import { ActionButton, Actions } from "../../../mobile/ui/Page";
import { trustedActionApi, type TrustedReceived } from "../../../services/apiTrusted";
import { getUsersApi } from "../../../services/apiUsers";
import { deletionDay } from "../Settings/family";
import { SettingsScreen } from "../Settings/SettingsScreen";
import { WhoBadge } from "../Transaction/HistorySheet";
import { givenText, momentText, receivedText, waitLabel } from "./trusted";
import { TrustedSheet } from "./TrustedSheet";

// Довірений доступ: що побачить близька людина, якщо з власником щось станеться.

export default function MobileTrusted() {
  usePageTitle("Довірений доступ");
  const { user: me } = useUserRole();
  const { data, isLoading, isError } = useTrusted();
  const users = useQuery({ queryKey: ["users"], queryFn: getUsersApi });
  const [editing, setEditing] = useState("");
  const [asking, setAsking] = useState<TrustedReceived | null>(null);
  const [closing, setClosing] = useState("");
  const action = useTrustedAction();

  const people = Array.isArray(users.data) ? users.data : [];
  const adults = people.filter((u) => u.id !== me?.id && u.role_id !== "child");
  const person = (id: string) => people.find((u) => u.id === id);
  const nameOf = (id: string) => person(id)?.name ?? "";
  const badge = (id: string) => {
    const u = person(id);
    return <WhoBadge user={u ? { id: u.id, name: u.name, avatar_url: u.avatar_url, role_id: u.role_id } : null} />;
  };
  const given = data?.given ?? [];
  const asked = given.filter((t) => t.state === "waiting");
  const opened = given.filter((t) => t.state === "open" && t.wait_days > 0);
  const editingPerson = person(editing);

  if (isLoading || users.isLoading || !data || adults.length === 0) {
    return (
      <SettingsScreen title="Довірений доступ">
        {isLoading || users.isLoading ? (
          <ScreenState loading />
        ) : isError ? (
          <ScreenState>Не вдалося завантажити доступ.</ScreenState>
        ) : !data ? (
          <Empty pose="tykho" title="Довірений доступ скоро буде">
            Сервер ще на старій версії. Після оновлення розділ запрацює сам.
          </Empty>
        ) : (
          <Empty pose="rodyna" title="Поки нікому довірити">
            Додайте в родину ще одного дорослого, і зможете довірити йому закрите від інших.
          </Empty>
        )}
      </SettingsScreen>
    );
  }

  return (
    <SettingsScreen title="Довірений доступ">
      {asked.map((t) => (
        <Section key={t.id} title={`${nameOf(t.trusted_id)} просить доступ`}>
          <Footnote>Якщо не відповісте, доступ відкриється {momentText(t.opens_at)}.</Footnote>
          <Actions>
            <ActionButton disabled={action.isPending} onClick={() => action.mutate({ act: () => trustedActionApi(t.id, "open"), done: "Доступ відкрито" })}>
              Відкрити зараз
            </ActionButton>
            <ActionButton $primary disabled={action.isPending} onClick={() => action.mutate({ act: () => trustedActionApi(t.id, "close"), done: "Ви відмовили" })}>
              Відмовити
            </ActionButton>
          </Actions>
        </Section>
      ))}

      {data.received.length > 0 && (
        <Section caption="Вам довіряють">
          <Group>
            {data.received.map((t) => (
              <Row
                key={t.id}
                to={t.state === "open" ? `/settings/trusted/${t.id}` : undefined}
                onClick={t.state === "open" ? undefined : () => setAsking(t)}
                leading={badge(t.owner_id)}
                title={nameOf(t.owner_id)}
                wrapSubtitle
                subtitle={receivedText(t)}
                trailing={t.state === "open" ? undefined : <Meta style={{ color: "var(--m-accent)" }}>{t.state === "waiting" ? "Скасувати" : "Попросити"}</Meta>}
                chevron={t.state === "open"}
              />
            ))}
          </Group>
        </Section>
      )}

      <div>
        <Section caption="Кому довіряєте ви">
          <Group>
            {adults.map((u) => {
              const t = given.find((g) => g.trusted_id === u.id);
              return (
                <Row
                  key={u.id}
                  onClick={() => setEditing(u.id)}
                  leading={badge(u.id)}
                  title={u.name}
                  wrapSubtitle
                  subtitle={t ? [givenText(t), t.seen_at > 0 && `Останній перегляд ${deletionDay(t.seen_at)}`].filter(Boolean).join(". ") : "Ще нічого не довірено"}
                  chevron
                />
              );
            })}
            {opened.map((t) => (
              <Row key={t.id} onClick={() => setClosing(t.id)} title={<span style={{ color: "var(--m-danger)" }}>Закрити доступ: {nameOf(t.trusted_id)}</span>} />
            ))}
          </Group>
        </Section>
        <Footnote>На випадок, якщо з вами щось станеться. Людина побачить лише вибране й нічого не зможе змінити. Сюрпризи лишаться сюрпризами.</Footnote>
      </div>

      {editingPerson && <TrustedSheet key={editing} person={editingPerson} access={given.find((g) => g.trusted_id === editing)} onClose={() => setEditing("")} />}
      <ConfirmSheet
        open={!!asking}
        onOpenChange={(open) => !open && setAsking(null)}
        message={
          asking?.state === "waiting"
            ? "Скасувати запит?"
            : `${nameOf(asking?.owner_id ?? "")} одразу дізнається про запит і зможе відмовити. Без відповіді доступ відкриється ${waitLabel(asking?.wait_days ?? 0).toLowerCase()}.`
        }
        cancelLabel={asking?.state === "waiting" ? "Лишити" : undefined}
        actions={[
          asking?.state === "waiting"
            ? { label: "Скасувати запит", destructive: true, onSelect: () => action.mutate({ act: () => trustedActionApi(asking.id, "cancel"), done: "Запит скасовано" }) }
            : { label: "Попросити доступ", onSelect: () => asking && action.mutate({ act: () => trustedActionApi(asking.id, "ask"), done: "Запит надіслано" }) },
        ]}
      />
      <ConfirmSheet
        open={!!closing}
        onOpenChange={(open) => !open && setClosing("")}
        message="Закрити доступ? Людина зможе попросити його знову."
        actions={[{ label: "Закрити", destructive: true, onSelect: () => action.mutate({ act: () => trustedActionApi(closing, "close"), done: "Доступ закрито" }) }]}
      />
    </SettingsScreen>
  );
}
