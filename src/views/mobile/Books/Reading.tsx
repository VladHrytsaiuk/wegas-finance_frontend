import { useId, useState } from "react";
import { format } from "date-fns";
import { HiOutlineStar, HiStar } from "react-icons/hi2";
import styled from "styled-components";

import { useBookAction } from "../../../hooks/useBooks";
import { RowInput } from "../../../mobile/ui/Field";
import { Group, Row, Section } from "../../../mobile/ui/Group";
import { Segmented } from "../../../mobile/ui/Segmented";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { saveReadingApi, type Book, type BookReader, type ReadingStatus } from "../../../services/apiBooks";
import { readingOf, STATUSES } from "./books";

const Stars = styled.span`
  display: inline-flex;
  margin-right: -8px;

  button {
    display: grid;
    place-items: center;
    width: 36px;
    height: 44px;
    border: none;
    background: none;
    color: var(--m-accent);
    cursor: pointer;
  }
`;

const NoteField = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;

  label {
    font-size: 15px;
    color: var(--m-label-2);
  }

  textarea {
    width: 100%;
    min-height: 160px;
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

  textarea:focus-visible {
    outline: 2px solid var(--m-accent);
    outline-offset: -1px;
  }
`;

function NoteSheet({ value, onSave, onClose }: { value: string; onSave: (note: string) => void; onClose: () => void }) {
  const id = useId();
  const [note, setNote] = useState(value);
  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title="Нотатка"
      footer={
        <PrimaryButton
          type="button"
          onClick={() => {
            onSave(note.trim());
            onClose();
          }}
        >
          Зберегти
        </PrimaryButton>
      }
    >
      <NoteField>
        <label htmlFor={id}>Бачите лише ви</label>
        <textarea id={id} name="book-note" maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
      </NoteField>
    </Sheet>
  );
}

type Mark = Omit<BookReader, "user_id" | "status"> & { status: ReadingStatus | "" };

/** Що з книжкою в мене: статус, а для прочитаної ще оцінка й день. */
export function MyReading({ book, userId }: { book: Book; userId?: string }) {
  const save = useBookAction();
  const [writing, setWriting] = useState(false);
  const mine = readingOf(book, userId);
  // Відповідь сервера ще в дорозі, а натиснуте вже видно.
  const [draft, setDraft] = useState<Mark | null>(null);
  const now = draft ?? mine;
  const status: ReadingStatus | "" = now?.status ?? "";
  const change = (next: Partial<Mark>) => {
    const reading: Mark = { status, rating: now?.rating ?? 0, note: now?.note ?? "", done_at: now?.done_at ?? "", ...next };
    setDraft(reading);
    save.mutate(() => saveReadingApi(book.id, reading), { onSettled: () => setDraft(null) });
  };

  return (
    <Section title="Моє читання">
      <Segmented label="Статус" value={status as ReadingStatus} onChange={(value) => value !== status && change({ status: value })} options={STATUSES} />
      {status && (
        <Group>
          {status === "done" && (
            <>
              <Row
                title="Оцінка"
                trailing={
                  <Stars role="group" aria-label="Оцінка">
                    {[1, 2, 3, 4, 5].map((n) => {
                      const on = (now?.rating ?? 0) >= n;
                      return (
                        // Дотик до тієї самої зірки прибирає оцінку.
                        <button key={n} type="button" aria-label={`${n} з 5`} aria-pressed={now?.rating === n} onClick={() => change({ rating: now?.rating === n ? 0 : n })}>
                          {on ? <HiStar size={24} /> : <HiOutlineStar size={24} />}
                        </button>
                      );
                    })}
                  </Stars>
                }
              />
              <Row
                title="Коли"
                trailing={
                  <RowInput
                    type="date"
                    style={{ flex: "none", width: "auto" }}
                    name="book-done"
                    aria-label="Коли прочитано"
                    max={format(new Date(), "yyyy-MM-dd")}
                    value={now?.done_at ?? ""}
                    onChange={(e) => e.target.value && change({ done_at: e.target.value })}
                  />
                }
              />
            </>
          )}
          <Row onClick={() => setWriting(true)} title="Нотатка" subtitle={now?.note || undefined} wrapSubtitle chevron />
          <Row onClick={() => change({ status: "" })} title={<span style={{ color: "var(--m-accent)" }}>Прибрати з мого читання</span>} />
        </Group>
      )}
      {writing && <NoteSheet value={now?.note ?? ""} onSave={(note) => change({ note })} onClose={() => setWriting(false)} />}
    </Section>
  );
}
