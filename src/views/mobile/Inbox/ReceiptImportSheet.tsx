import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import toast from "react-hot-toast";
import { HiOutlineDocumentArrowUp } from "react-icons/hi2";

import { ingestReceiptUrlApi, ingestReceiptXmlApi } from "../../../services/apiInbox";
import { Footnote, RowInput } from "../../../mobile/ui/Field";
import { Group, Row } from "../../../mobile/ui/Group";
import { Segmented } from "../../../mobile/ui/Segmented";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { Tile } from "../../../mobile/ui/Tile";

// Електронний чек: XML-файл або посилання. Замінює старе вікно ReceiptImportModal,
// яке досі відкривалось на телефоні з панелі «+».

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ReceiptImportSheet({ open, onOpenChange }: Props) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const input = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<"xml" | "url">("xml");
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState("");

  const upload = useMutation({
    mutationFn: () => (mode === "xml" ? ingestReceiptXmlApi(file!) : ingestReceiptUrlApi(url.trim())),
    onSuccess: (entry) => {
      queryClient.invalidateQueries({ queryKey: ["inbox"] });
      toast.success("Чек додано");
      onOpenChange(false);
      // Далі з чеком усе одно треба щось зробити — одразу відкриваємо його.
      navigate(`/inbox/${entry.id}`);
    },
    onError: (error) =>
      toast.error(
        (axios.isAxiosError(error) && error.response?.data?.error) ||
          (mode === "xml"
            ? "Не вдалося прочитати файл. Перевірте, що це XML чека"
            : "Не вдалося відкрити чек. Перевірте посилання"),
      ),
  });

  const ready = mode === "xml" ? !!file : /^https?:\/\/\S+/.test(url.trim());

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Електронний чек"
      footer={
        <PrimaryButton type="button" disabled={!ready || upload.isPending} onClick={() => upload.mutate()}>
          {upload.isPending ? "Обробляємо…" : "Додати чек"}
        </PrimaryButton>
      }
    >
      <Segmented
        label="Звідки чек"
        value={mode}
        onChange={setMode}
        options={[
          { value: "xml", label: "XML-файл" },
          { value: "url", label: "Посилання" },
        ]}
      />
      <div>
        <Group>
          {mode === "xml" ? (
            <Row
              onClick={() => input.current?.click()}
              leading={<Tile icon={<HiOutlineDocumentArrowUp size={20} />} tint="green" />}
              title={file ? file.name : "Обрати файл"}
              subtitle={file ? "Натисніть, щоб обрати інший" : undefined}
              chevron
            />
          ) : (
            <Row
              title={
                <RowInput
                  $align="left"
                  type="url"
                  name="receipt-url"
                  inputMode="url"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  aria-label="Посилання на чек"
                  placeholder="https://cabinet.tax.gov.ua/…"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                />
              }
            />
          )}
        </Group>
        <Footnote>Чек одразу відкриється: створіть з нього операцію або звʼяжіть з наявною. Він також буде в «Операціях», у вкладці «Чеки».</Footnote>
      </div>
      <input
        ref={input}
        type="file"
        hidden
        aria-label="XML-файл чека"
        accept=".xml,text/xml,application/xml"
        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
      />
    </Sheet>
  );
}
