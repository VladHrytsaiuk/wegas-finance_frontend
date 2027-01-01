import { useEffect, useRef, useState, type DragEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import toast from "react-hot-toast";
import { HiOutlineDocumentArrowUp } from "react-icons/hi2";
import styled from "styled-components";

import { useIsMobile } from "../../../hooks/useIsMobile";
import { getAccountsApi, type Account } from "../../../services/apiAccounts";
import { detectStatementApi, type DetectedStatement } from "../../../services/apiImport";
import { createInboxPhotoApi, ingestReceiptUrlApi, ingestReceiptFileApi, type InboxEntry } from "../../../services/apiInbox";
import { compressImage } from "../../../utils/compressor";
import { useAccountBank } from "../../../mobile/accountBank";
import { AccountTile } from "../../../mobile/accountTile";
import { AccountGroups } from "../../../mobile/ui/AccountGroups";
import { Footnote, RowInput } from "../../../mobile/ui/Field";
import { Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { Hasyk } from "../../../mobile/ui/Hasyk";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { plural } from "../../../mobile/plural";
import { BANK_LABEL } from "./banks";
import { uploadBatch, type BatchResult } from "./batch";
import { ImportSheet } from "./ImportSheet";

// Одна кнопка на все: XML чека, фото чека або виписка. Що це за файл і якого він
// рахунку, визначаємо самі; питаємо, лише коли картки з виписки в нас немає.
// Чеків можна закинути скільки завгодно одразу, виписку — одну.

const Working = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 8px 0 24px;
  font-size: 16px;
  color: var(--m-label-2);
  font-variant-numeric: tabular-nums;
`;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Файли вже є: їх перетягнули у вікно. */
  dropped?: File[];
}

const isPhoto = (file: File) => file.type.startsWith("image/") || /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name);
const isPdf = (file: File) => /\.pdf$/i.test(file.name);
const isReceipt = (file: File) => /\.xml$/i.test(file.name) || /\bxml$/.test(file.type);

const receiptFrom = async (source: File | string): Promise<InboxEntry> => {
  if (typeof source === "string") return ingestReceiptUrlApi(source);
  if (isReceipt(source) || isPdf(source)) return ingestReceiptFileApi(source);
  const data = new FormData();
  data.append("json", "{}");
  data.append("file", await compressImage(source));
  return createInboxPhotoApi(data);
};

const isStatement = (file: File) => /\.(pdf|csv|xlsx?)$/i.test(file.name);
const UNREADABLE = "Не вдалося прочитати чек. Спробуйте інший файл";
const reasonOf = (error: unknown, fallback: string): string => (axios.isAxiosError(error) && error.response?.data?.error) || fallback;
const failure = (error: unknown, fallback: string) => toast.error(reasonOf(error, fallback));

const receipts = (n: number) => `${n} ${plural(n, "чек", "чеки", "чеків")}`;
const repeatedText = (n: number) => `${n} ${plural(n, "вже був", "вже були", "вже були")}`;
/** «Додано 12 чеків, 2 вже були». */
const summary = ({ added, repeated }: BatchResult) =>
  [added.length > 0 ? `Додано ${receipts(added.length)}` : "", repeated > 0 ? repeatedText(repeated) : ""].filter(Boolean).join(", ") || "Жодного чека не додано";

export function UploadSheet({ open, onOpenChange, dropped }: Props) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const bankOf = useAccountBank();
  const input = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState("");
  const [statement, setStatement] = useState<{ file: File; found: DetectedStatement } | null>(null);
  const [account, setAccount] = useState<Account | null>(null);
  const { data: accounts = [] } = useQuery({ queryKey: ["accounts"], queryFn: getAccountsApi });

  const receipt = useMutation({
    mutationFn: receiptFrom,
    onSuccess: (entry) => {
      queryClient.invalidateQueries({ queryKey: ["inbox"] });
      if (entry.duplicate) toast("Цей чек уже є, відкриваємо його");
      else toast.success("Чек додано");
      onOpenChange(false);
      // Далі з чеком усе одно треба щось зробити — одразу відкриваємо його.
      navigate(`/inbox/${entry.id}`);
    },
    onError: (error, source) =>
      failure(error, typeof source === "string" ? "Не вдалося відкрити чек. Перевірте посилання" : UNREADABLE),
  });

  // Пачка дорахується, навіть якщо аркуш закрили: тоді скажемо підсумок окремо.
  const shown = useRef(true);
  useEffect(() => {
    shown.current = true;
    return () => {
      shown.current = false;
    };
  }, []);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<BatchResult | null>(null);
  const toReceipts = () => {
    onOpenChange(false);
    navigate(isMobile ? "/transactions?filter=inbox" : "/inbox");
  };
  const batch = useMutation({
    mutationFn: async (files: File[]) => {
      setProgress(0);
      const good = files.filter((f) => isPhoto(f) || isReceipt(f) || isPdf(f));
      const done = await uploadBatch(good, receiptFrom, (error) => reasonOf(error, UNREADABLE), setProgress);
      for (const file of files) {
        if (good.includes(file)) continue;
        done.failed.push({ name: file.name, reason: isStatement(file) ? "Це не чек. Якщо це виписка, завантажте її окремо" : "Такий файл не підтримується" });
      }
      return done;
    },
    onSuccess: (done) => {
      // Чеки могли одразу звʼязатися з операціями й розділити їх на товари.
      for (const key of done.added.length > 0 ? ["inbox", "transactions", "transactions-infinite", "stats"] : []) queryClient.invalidateQueries({ queryKey: [key] });
      if (done.failed.length > 0 && shown.current) {
        setResult(done);
        return;
      }
      if (done.failed.length > 0) toast.error(`${summary(done)}, не прочитали ${done.failed.length}`);
      else if (done.added.length > 0) toast.success(summary(done));
      else toast(summary(done));
      if (shown.current) toReceipts();
    },
  });

  const detect = useMutation({
    mutationFn: async (file: File) => {
      const [found, list] = await Promise.all([
        detectStatementApi(file),
        queryClient.ensureQueryData({ queryKey: ["accounts"], queryFn: getAccountsApi }),
      ]);
      return { file, found, account: list.find((a) => a.id === found.account_id) ?? null };
    },
    onSuccess: ({ file, found, account: known }) => {
      if (found.bank_type === "receipt") return receipt.mutate(file);
      setStatement({ file, found });
      setAccount(known);
    },
    onError: (error) => failure(error, "Не вдалося прочитати файл. Спробуйте ще раз"),
  });

  const busy = receipt.isPending || detect.isPending || batch.isPending;
  const take = (files: File[]) => {
    const [file] = files;
    if (!file || busy) return;
    if (files.length > 1) {
      batch.mutate(files);
      return;
    }
    if (isPhoto(file) || isReceipt(file)) receipt.mutate(file);
    else if (isStatement(file)) detect.mutate(file);
    else toast.error("Такий файл не підтримується. Потрібні XML, фото, PDF, Excel або CSV");
  };

  // Перетягнуті у вікно файли обробляємо раз, щойно аркуш відкрився.
  const taken = useRef<File[]>(undefined);
  useEffect(() => {
    if (!dropped || taken.current === dropped) return;
    taken.current = dropped;
    take(dropped);
  });

  if (statement && account) {
    return (
      <ImportSheet
        key={account.id}
        open={open}
        onOpenChange={onOpenChange}
        account={account}
        file={statement.file}
        onChangeAccount={() => setAccount(null)}
        onAnotherFile={() => {
          setAccount(null);
          setStatement(null);
        }}
      />
    );
  }

  if (statement) {
    const { bank_type, cards, card_ends = [], suggested } = statement.found;
    const usable = accounts.filter((a) => !a.is_group && !a.is_archived && !a.closed);
    const likely = usable.filter((a) => suggested.includes(a.id));
    const others = usable.filter((a) => !suggested.includes(a.id));
    const row = (a: Account) => (
      <Row key={a.id} onClick={() => setAccount(a)} leading={<AccountTile account={a} />} title={a.name} subtitle={[bankOf(a), a.card_number ? `•• ${a.card_number.slice(-4)}` : a.currency].filter(Boolean).join(" · ")} chevron />
    );
    return (
      <Sheet open={open} onOpenChange={onOpenChange} title="Чия це виписка?">
        <Footnote style={{ margin: 0 }}>
          {bank_type !== "table" && (BANK_LABEL[bank_type] ?? "Банк")}
          {bank_type === "table" ? "Виберіть рахунок, до якого вона належить." : cards.length > 0
            ? `, картка ${cards.map((c) => `•${c}`).join(", ")}. Впишіть ці цифри в рахунку, і наступного разу ми не питатимемо.`
            : card_ends.length > 0
              ? `, номер картки закінчується на ${card_ends.join(", ")}. Впишіть останні 4 цифри картки в рахунку, і наступного разу ми не питатимемо.`
              : ". Номера картки у файлі немає, тож виберіть рахунок."}
        </Footnote>
        {likely.length > 0 && (
          <Section caption="Схоже на">
            <Group>{likely.map(row)}</Group>
          </Section>
        )}
        {others.length > 0 && (
          <Section caption={likely.length > 0 ? "Інші рахунки" : "Рахунки"}>
            <AccountGroups accounts={others} row={row} />
          </Section>
        )}
      </Sheet>
    );
  }

  if (result) {
    const linked = result.added.filter((e) => e.status === "linked").length;
    return (
      <Sheet
        open={open}
        onOpenChange={onOpenChange}
        title={result.added.length > 0 ? "Чеки завантажено" : "Чеки не додано"}
        cancelLabel="Закрити"
        footer={
          <PrimaryButton type="button" onClick={result.added.length > 0 ? toReceipts : () => setResult(null)}>
            {result.added.length > 0 ? "До чеків" : "Обрати інші файли"}
          </PrimaryButton>
        }
      >
        <Group>
          <Row title="Додано" trailing={<Meta>{result.added.length}</Meta>} />
          {linked > 0 && <Row title="Одразу звʼязано з операціями" trailing={<Meta>{linked}</Meta>} />}
          {result.repeated > 0 && <Row title="Уже були" trailing={<Meta>{result.repeated}</Meta>} />}
        </Group>
        <Section caption={`Не додано: ${result.failed.length}`}>
          <Group>
            {result.failed.map((f, i) => (
              <Row key={i} title={f.name} subtitle={f.reason} wrapSubtitle />
            ))}
          </Group>
        </Section>
      </Sheet>
    );
  }

  const link = url.trim();
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Завантажити файл"
      footer={
        link ? (
          <PrimaryButton type="button" disabled={busy || !/^https?:\/\/\S+/.test(link)} onClick={() => receipt.mutate(link)}>
            {receipt.isPending ? "Обробляємо…" : "Додати чек за посиланням"}
          </PrimaryButton>
        ) : undefined
      }
    >
      {busy ? (
        <Working role="status">
          <Hasyk pose={detect.isPending ? "vypyska" : "zavantazhennia"} width={150} />
          {detect.isPending
            ? "Визначаємо банк і рахунок…"
            : batch.isPending
              ? `Додаємо чеки: ${progress} з ${batch.variables.filter((f) => isPhoto(f) || isReceipt(f) || isPdf(f)).length}`
              : "Додаємо чек…"}
        </Working>
      ) : (
        <>
          <div
            onDragOver={(e: DragEvent) => e.preventDefault()}
            onDrop={(e: DragEvent) => {
              e.preventDefault();
              e.stopPropagation();
              take(Array.from(e.dataTransfer.files));
            }}
          >
            <PrimaryButton type="button" onClick={() => input.current?.click()}>
              <HiOutlineDocumentArrowUp size={20} aria-hidden="true" style={{ verticalAlign: "-4px", marginRight: 8 }} />
              Обрати файли
            </PrimaryButton>
            <Footnote>
              Чеки (XML, PDF з АТБ чи каси A-Check або фото), можна багато одразу, чи одна виписка будь-якого банку в Excel або CSV (monobank, ПриватБанку й Ощадбанку також у PDF). Що це за файл, визначимо самі.
              {!isMobile && " Файли можна й просто перетягнути у вікно."}
            </Footnote>
          </div>
          <Section caption="Або посилання на чек">
            <Group>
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
            </Group>
          </Section>
        </>
      )}
      <input
        ref={input}
        type="file"
        multiple
        hidden
        aria-label="Чек або виписка"
        accept=".xml,.pdf,.csv,.xls,.xlsx,image/*"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          take(files);
        }}
      />
    </Sheet>
  );
}
