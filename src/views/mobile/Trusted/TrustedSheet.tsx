import { useId, useState } from "react";
import { useNavigate } from "react-router-dom";
import styled from "styled-components";

import { desk } from "../../../desktop/pane";
import { useTrustedAction } from "../../../hooks/useTrusted";
import { ConfirmSheet } from "../../../mobile/ui/ConfirmSheet";
import { Footnote, Switch } from "../../../mobile/ui/Field";
import { Group, Meta, Row } from "../../../mobile/ui/Group";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { removeTrustedApi, saveTrustedApi, type TrustedGiven } from "../../../services/apiTrusted";
import type { UserProfile } from "../../../services/apiUsers";
import { WAITS, waitLabel } from "./trusted";

const Note = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;

  label {
    font-size: 15px;
    color: var(--m-label-2);
  }

  textarea {
    width: 100%;
    min-height: 104px;
    box-sizing: border-box;
    padding: 12px 14px;
    border: 1px solid var(--m-separator);
    border-radius: 12px;
    background: var(--m-card);
    font: inherit;
    font-size: 17px;
    line-height: 1.4;
    color: var(--m-label);
    resize: vertical;
  }

  textarea::placeholder {
    color: var(--m-label-3);
  }

  textarea:focus-visible {
    outline: 2px solid var(--m-accent);
    outline-offset: -1px;
  }

  ${desk} {
    label {
      font-size: 13px;
    }

    textarea {
      font-size: 15px;
    }
  }
`;

/** Що побачить людина, коли й за якою запискою. */
export function TrustedSheet({ person, access, onClose }: { person: UserProfile; access?: TrustedGiven; onClose: () => void }) {
  const navigate = useNavigate();
  const noteId = useId();
  const [invest, setInvest] = useState(access?.invest ?? true);
  const [accounts, setAccounts] = useState(access?.accounts ?? true);
  const [note, setNote] = useState(access?.note ?? "");
  const [wait, setWait] = useState(access?.wait_days ?? 7);
  const [picking, setPicking] = useState(false);
  const [removing, setRemoving] = useState(false);
  const action = useTrustedAction(onClose);
  const busy = action.isPending;

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Довірити: ${person.name}`}
      footer={
        <PrimaryButton
          type="button"
          disabled={busy || (!invest && !accounts && !note.trim())}
          onClick={() => action.mutate({ act: () => saveTrustedApi(person.id, { invest, accounts, note: note.trim(), wait_days: wait }), done: "Збережено" })}
        >
          {busy ? "Збереження…" : "Зберегти"}
        </PrimaryButton>
      }
    >
      <Group>
        <Row title="Інвестиції" trailing={<Switch label="Показати інвестиції" checked={invest} onChange={setInvest} />} />
        <Row
          title="Закриті рахунки"
          wrapSubtitle
          subtitle="З операціями й особистими кредитами"
          trailing={<Switch label="Показати закриті рахунки" checked={accounts} onChange={setAccounts} />}
        />
        <Row onClick={() => setPicking(true)} title="Відкрити" trailing={<Meta>{wait ? `${waitLabel(wait)} після запиту` : waitLabel(wait)}</Meta>} chevron />
      </Group>
      <div>
        <Note>
          <label htmlFor={noteId}>Записка</label>
          <textarea id={noteId} name="trusted-note" maxLength={4000} placeholder="Де лежать документи, до кого звернутися" value={note} onChange={(e) => setNote(e.target.value)} />
        </Note>
        <Footnote>Паролів і кодів сюди не пишіть.</Footnote>
      </div>
      {access && (
        <Group>
          <Row onClick={() => navigate(`/settings/trusted/${access.id}`)} title="Переглянути, що буде видно" chevron />
          <Row onClick={busy ? undefined : () => setRemoving(true)} title={<span style={{ color: "var(--m-danger)" }}>Забрати доступ</span>} />
        </Group>
      )}
      <ConfirmSheet
        open={picking}
        onOpenChange={setPicking}
        message="Після запиту у вас буде цей час, щоб відмовити. Якщо не відповісте, доступ відкриється сам."
        actions={WAITS.map((w) => ({ label: `${w === wait ? "✓ " : ""}${w ? waitLabel(w) : "Одразу, без запиту"}`, onSelect: () => setWait(w) }))}
      />
      <ConfirmSheet
        open={removing}
        onOpenChange={setRemoving}
        message={`${person.name} більше не побачить довіреного. Записку буде стерто.`}
        actions={[{ label: "Забрати доступ", destructive: true, onSelect: () => access && action.mutate({ act: () => removeTrustedApi(access.id), done: "Доступ забрано" }) }]}
      />
    </Sheet>
  );
}
