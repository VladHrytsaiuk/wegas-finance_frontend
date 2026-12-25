import { useEffect, useRef, useState, type DragEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { HiOutlineDocumentArrowUp } from "react-icons/hi2";

import { useIsMobile } from "../../../hooks/useIsMobile";
import { uploadImportApi } from "../../../services/apiInvest";
import { Footnote } from "../../../mobile/ui/Field";
import { Group, Row, Section } from "../../../mobile/ui/Group";
import { ScreenState } from "../../../mobile/ui/Loader";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { AccountSheet } from "./AccountSheet";
import { InvestAccountTile } from "./parts";
import { showError, usePortfolio, useRefreshInvest } from "./useInvest";

// Файл від брокера, біржі чи банку. Питаємо лише, якого він рахунку; що в ньому,
// покаже попередній перегляд. До підтвердження в журнал нічого не потрапляє.

const TYPES = ".xml,.csv,.xlsx,.xls,.pdf,.txt";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Файл уже є: його перетягнули у вікно. */
  dropped?: File;
  /** Рахунок відомий: завантажуємо з його екрана. */
  accountId?: string;
}

export function UploadSheet({ open, onOpenChange, dropped, accountId }: Props) {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const refresh = useRefreshInvest();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | undefined>(dropped);
  const [adding, setAdding] = useState(false);
  const { data: portfolio } = usePortfolio();
  const accounts = (portfolio?.accounts ?? []).filter((a) => !a.is_archived);

  const upload = useMutation({
    mutationFn: ({ source, account }: { source: File; account: string }) => uploadImportApi(source, account, ""),
    onSuccess: async (result) => {
      await refresh();
      onOpenChange(false);
      navigate(`/investments/sources/${result.id}`);
    },
    onError: (error) => {
      setFile(undefined);
      showError("Не вдалося прочитати файл. Спробуйте інший")(error);
    },
  });

  const take = (next: File | undefined) => {
    if (!next || upload.isPending) return;
    if (!/\.(xml|csv|xlsx?|pdf|txt)$/i.test(next.name)) {
      toast.error("Такий файл не підтримується. Потрібні XML, CSV, Excel або PDF");
      return;
    }
    setFile(next);
    if (accountId) upload.mutate({ source: next, account: accountId });
  };

  // Файл перетягнули просто на екран рахунку.
  const taken = useRef(false);
  useEffect(() => {
    if (!dropped || !accountId || taken.current) return;
    taken.current = true;
    upload.mutate({ source: dropped, account: accountId });
  });

  const choosing = !!file && !accountId && !upload.isPending;
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={choosing ? "З якого рахунку файл?" : "Завантажити файл"}>
      {upload.isPending ? (
        <ScreenState loading>Читаємо файл…</ScreenState>
      ) : choosing ? (
        <Section>
          <Group>
            {accounts.map((a) => (
              <Row key={a.id} onClick={() => upload.mutate({ source: file, account: a.id })} leading={<InvestAccountTile account={a} size={30} />} title={a.name} chevron />
            ))}
            <Row onClick={() => setAdding(true)} title="Новий рахунок…" chevron />
          </Group>
          <Footnote>{file.name}</Footnote>
        </Section>
      ) : (
        <>
          <div
            onDragOver={(e: DragEvent) => e.preventDefault()}
            onDrop={(e: DragEvent) => {
              e.preventDefault();
              e.stopPropagation();
              take(e.dataTransfer.files[0]);
            }}
          >
            <PrimaryButton type="button" onClick={() => input.current?.click()}>
              <HiOutlineDocumentArrowUp size={20} aria-hidden="true" style={{ verticalAlign: "-4px", marginRight: 8 }} />
              Обрати файл
            </PrimaryButton>
            <Footnote>
              XML, CSV, Excel або PDF. Спершу покажемо, що у файлі, і нічого не запишемо без вашої згоди.
              {!isMobile && " Файл можна й просто перетягнути у вікно."}
            </Footnote>
          </div>
          <Section caption="Де взяти файл">
            <Group>
              <Row title="Interactive Brokers" subtitle="Performance & Reports, Flex Queries, формат XML" wrapSubtitle />
              <Row title="Binance, WhiteBIT, Bybit" subtitle="Історія угод або транзакцій, експорт у CSV" wrapSubtitle />
              <Row title="ICU, Freedom24, Inzhur" subtitle="Звіт брокера за період: Excel, CSV або PDF" wrapSubtitle />
              <Row title="Дія, monobank, ПриватБанк" subtitle="Виписка з операціями за облігаціями" wrapSubtitle />
            </Group>
          </Section>
        </>
      )}
      <input
        ref={input}
        type="file"
        hidden
        aria-label="Файл з операціями"
        accept={TYPES}
        onChange={(e) => {
          const next = e.target.files?.[0];
          e.target.value = "";
          take(next);
        }}
      />
      {adding && <AccountSheet nested open onOpenChange={setAdding} onSaved={(a) => file && upload.mutate({ source: file, account: a.id })} />}
    </Sheet>
  );
}
