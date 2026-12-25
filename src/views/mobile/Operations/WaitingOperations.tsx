import { useState } from "react";
import { HiOutlineCloudArrowUp, HiOutlineExclamationTriangle } from "react-icons/hi2";

import { useSettings } from "../../../context/SettingsContext";
import { ConfirmSheet, type ConfirmAction } from "../../../mobile/ui/ConfirmSheet";
import { Footnote } from "../../../mobile/ui/Field";
import { Amount, Group, Row, Section } from "../../../mobile/ui/Group";
import { Tile } from "../../../mobile/ui/Tile";
import { canEdit, discard, resend, toFiles, useWaitingOperations, type OutboxEntry } from "../../../offline/outbox";
import { formatMoney } from "../../../utils/helpers";
import { AddSheet } from "../AddSheet/AddSheet";
import type { OperationDraft } from "../AddSheet/draft";

// Операції, збережені без звʼязку: видно, що вони не загубились, і можна
// виправити чи прибрати, поки їх не надіслано.

/** Файли лежать у черзі окремо: спершу фото нової речі, потім фото операції. */
function draftOf(entry: OutboxEntry): OperationDraft {
  const files = toFiles(entry.files);
  const split = entry.assetFiles ?? 0;
  const draft = entry.draft!;
  return {
    ...draft,
    photos: files.slice(split),
    newAsset: draft.newAsset && { ...draft.newAsset, files: files.slice(0, split) },
  };
}

export function WaitingOperations() {
  const waiting = useWaitingOperations();
  const { language } = useSettings();
  const [chosenId, setChosenId] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState<{ id: string; draft: OperationDraft } | null>(null);
  // Поки обирають дію, запис міг піти сам: тоді й обирати вже нічого.
  const chosen = waiting.find((entry) => entry.id === chosenId);

  const actions = (entry: OutboxEntry): ConfirmAction[] => [
    ...(canEdit(entry)
      ? [{ label: "Змінити", onSelect: () => setEditing({ id: entry.id, draft: draftOf(entry) }) }]
      : []),
    ...(entry.error ? [{ label: "Надіслати ще раз", onSelect: () => void resend(entry.id) }] : []),
    { label: "Видалити", destructive: true, onSelect: () => void discard(entry.id) },
  ];

  if (waiting.length === 0 && !editing) return null;
  return (
    <>
      {waiting.length > 0 && (
        <Section caption={`Ще не надіслано · ${waiting.length}`}>
          <Group>
            {waiting.map((entry) => (
              <Row
                key={entry.id}
                onClick={() => {
                  setChosenId(entry.id);
                  setMenuOpen(true);
                }}
                leading={
                  <Tile
                    icon={entry.error ? <HiOutlineExclamationTriangle size={20} /> : <HiOutlineCloudArrowUp size={20} />}
                    tint={entry.error ? "orange" : "gray"}
                  />
                }
                title={entry.view?.title ?? "Операція"}
                subtitle={entry.error ?? entry.view?.subtitle}
                wrapSubtitle={!!entry.error}
                trailing={
                  entry.view && entry.view.amount > 0 ? (
                    <Amount $tone={entry.view.sign === "+" ? "income" : "default"}>
                      {entry.view.sign}
                      {formatMoney(entry.view.amount, entry.view.currency, language)}
                    </Amount>
                  ) : undefined
                }
                chevron
              />
            ))}
          </Group>
          {waiting.some((entry) => !entry.error) && (
            <Footnote>Надішлемо самі, коли буде звʼязок. Баланс зміниться після цього.</Footnote>
          )}
        </Section>
      )}

      <ConfirmSheet
        open={menuOpen && !!chosen}
        onOpenChange={setMenuOpen}
        message={
          chosen
            ? chosen.error
              ? `«${chosen.view?.title}» не прийнято: ${chosen.error}`
              : canEdit(chosen)
                ? `«${chosen.view?.title}» ще не надіслано.`
                : `Прибрати «${chosen.view?.title}» із черги? Якщо сервер уже встиг записати, операція зʼявиться у списку.`
            : ""
        }
        actions={chosen ? actions(chosen) : []}
      />
      {editing && (
        <AddSheet
          key={editing.id}
          open
          onOpenChange={(open) => !open && setEditing(null)}
          onUpload={() => undefined}
          resume={editing}
          title="Ненадіслана операція"
        />
      )}
    </>
  );
}
