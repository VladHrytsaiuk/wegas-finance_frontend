import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { HiOutlinePhoto, HiOutlineTrash, HiOutlineViewfinderCircle } from "react-icons/hi2";
import styled from "styled-components";
import toast from "react-hot-toast";

import { useBookAction, useBooks } from "../../../hooks/useBooks";
import { useUserRole } from "../../../hooks/useUserRole";
import { moneyInput, parseMinor } from "../../../mobile/decimal";
import { numberField } from "../../../mobile/numberField";
import { ConfirmSheet } from "../../../mobile/ui/ConfirmSheet";
import { Footnote, RowInput } from "../../../mobile/ui/Field";
import { Group, Meta, Row } from "../../../mobile/ui/Group";
import { Segmented } from "../../../mobile/ui/Segmented";
import { PrimaryButton, Sheet, SheetTextButton } from "../../../mobile/ui/Sheet";
import { getBookInfoApi, removeBookPhotoApi, saveBookApi, saveBookPhotoApi, type Book, type BookInput } from "../../../services/apiBooks";
import { getUsersApi } from "../../../services/apiUsers";
import { compressImage } from "../../../utils/compressor";
import { CURRENCY_CHOICES } from "../../../utils/currency";
import { getUploadedFileUrl } from "../../../utils/helpers";
import { fromDateInput, toDateInput } from "../Assets/assets";
import { LANGUAGES, languageLabel, toIsbn } from "./books";
import { Scanner } from "./Scanner";

const Picture = styled.img`
  align-self: center;
  width: 110px;
  height: 160px;
  border-radius: 8px;
  object-fit: cover;
`;

interface BookSheetProps {
  book?: Book;
  /** Що вже відомо про нову: зі сканера, чека чи бажання. */
  draft?: Partial<BookInput>;
  onClose: () => void;
  onSaved?: (book: Book) => void;
}

/** Нова книжка або зміна наявної. За номером ISBN назву й автора шукаємо в каталогах. */
export function BookSheet({ book, draft, onClose, onSaved }: BookSheetProps) {
  const from = book ?? draft;
  const photoInput = useRef<HTMLInputElement>(null);
  const { user, role } = useUserRole();
  const { data: members = [] } = useQuery({ queryKey: ["users"], queryFn: getUsersApi });
  const { data: books } = useBooks();
  const [isbn, setIsbn] = useState(from?.isbn ?? "");
  // null — поле ще не чіпали, тож його може заповнити каталог.
  const [typedTitle, setTitle] = useState<string | null>(from?.title || null);
  const [typedAuthor, setAuthor] = useState<string | null>(from?.author || null);
  const [typedLanguage, setLanguage] = useState<string | null>(book ? book.language : null);
  const [shelf, setShelf] = useState(from?.shelf ?? "");
  const [owner, setOwner] = useState(from?.owner_id ?? "");
  const [price, setPrice] = useState(from?.price ? moneyInput(from.price) : "");
  const [currency, setCurrency] = useState(from?.currency || "UAH");
  const [date, setDate] = useState(toDateInput(from?.purchase_date));
  const [photo, setPhoto] = useState<File | null>(null);
  const [noPhoto, setNoPhoto] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [picker, setPicker] = useState<"language" | "owner" | "shelf" | null>(null);

  const number = toIsbn(isbn);
  const known = !book || number !== book.isbn;
  const info = useQuery({ queryKey: ["book-info", number], queryFn: () => getBookInfoApi(number), enabled: !!number && known, retry: false, staleTime: Infinity });
  const hint = known ? info.data : undefined;
  const title = typedTitle ?? hint?.title ?? "";
  const author = typedAuthor ?? hint?.author ?? "";
  const found = hint?.language ?? "";
  const language = typedLanguage ?? (found && !LANGUAGES.some((l) => l.value === found) ? "other" : found);
  const twin = number ? books?.find((b) => b.isbn === number && b.id !== book?.id) : undefined;
  const shelves = [...new Set((books ?? []).map((b) => b.shelf).filter(Boolean))].sort((a, b) => a.localeCompare(b, "uk"));

  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : ""), [photo]);
  useEffect(() => () => URL.revokeObjectURL(preview), [preview]);
  const picture = preview || (book && !noPhoto ? getUploadedFileUrl(book.photo) : "");

  const save = useBookAction(book ? "Книжку змінено" : "Додано в бібліотеку", onClose);
  const badNumber = !!isbn.trim() && !number;
  const submit = () =>
    save.mutate(async () => {
      const saved = await saveBookApi(
        {
          title: title.trim(),
          author: author.trim(),
          isbn: number,
          language,
          shelf: shelf.trim(),
          owner_id: owner,
          price: parseMinor(price),
          currency,
          purchase_date: fromDateInput(date),
          ...(!book && { transaction_id: draft?.transaction_id, item: draft?.item, cover: !photo && !!hint?.cover }),
        },
        book?.id,
      );
      // Сама книжка вже є: через фото не просимо додавати її вдруге.
      await (photo ? saveBookPhotoApi(saved.id, photo) : noPhoto && book?.photo ? removeBookPhotoApi(saved.id) : Promise.resolve()).catch(() => toast.error("Книжку збережено, а фото ні"));
      onSaved?.(saved);
    });

  const say = badNumber
    ? "Перевірте цифри: це не номер книжки."
    : twin
      ? `Така вже є: «${twin.title}»${twin.shelf ? `, полиця «${twin.shelf}»` : ""}.`
      : info.isFetching
        ? "Шукаю в каталогах…"
        : info.isError
          ? "Каталог зараз не відповідає. Впишіть назву самі."
          : hint && !hint.title
            ? "У каталогах цієї книжки немає. Впишіть назву самі."
            : hint?.latin && typedTitle === null
              ? "У каталозі назву записано латинкою. Перепишіть її українською."
              : "";

  return (
    <>
      <Sheet
        open={!scanning}
        onOpenChange={(open) => !open && !scanning && onClose()}
        title={book ? "Змінити книжку" : "Нова книжка"}
        footer={
          <PrimaryButton type="button" disabled={save.isPending || !title.trim() || badNumber} onClick={submit}>
            {save.isPending ? "Збереження…" : book ? "Зберегти" : "Додати"}
          </PrimaryButton>
        }
      >
        <div>
          <Group>
            <Row
              title="ISBN"
              trailing={
                <RowInput type="text" name="book-isbn" inputMode="numeric" aria-label="Номер книжки ISBN" aria-invalid={badNumber || undefined} placeholder="978…" maxLength={20} value={isbn} onChange={(e) => setIsbn(e.target.value)} />
              }
            />
            <Row onClick={() => setScanning(true)} leading={<HiOutlineViewfinderCircle size={22} color="var(--m-accent)" aria-hidden="true" />} title="Сканувати штрихкод" />
          </Group>
          <div role="status">{say && <Footnote>{say}</Footnote>}</div>
        </div>
        <Group>
          <Row title="Назва" trailing={<RowInput type="text" name="book-title" aria-label="Назва" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />} />
          <Row title="Автор" trailing={<RowInput type="text" name="book-author" aria-label="Автор" maxLength={200} value={author} onChange={(e) => setAuthor(e.target.value)} />} />
          <Row onClick={() => setPicker("language")} title="Мова" trailing={<Meta>{languageLabel(language) || "Не вказано"}</Meta>} chevron />
        </Group>
        <Group>
          <Row
            title="Полиця"
            trailing={<RowInput type="text" name="book-shelf" aria-label="Полиця" placeholder="Вітальня, верхня" maxLength={200} value={shelf} onChange={(e) => setShelf(e.target.value)} />}
          />
          {shelves.length > 0 && !shelf && <Row onClick={() => setPicker("shelf")} title={<span style={{ color: "var(--m-accent)" }}>Вибрати з наявних</span>} />}
          {role !== "child" && members.length > 1 && (
            <Row onClick={() => setPicker("owner")} title="Чия" trailing={<Meta>{members.find((m) => m.id === owner)?.name ?? "Спільна"}</Meta>} chevron />
          )}
        </Group>
        <Group>
          <Row title="Ціна" trailing={<RowInput type="text" name="book-price" inputMode="decimal" aria-label="Ціна" placeholder="0,00" {...numberField(price, setPrice)} />} />
          <Row
            title="Куплено"
            trailing={
              date ? (
                <RowInput type="date" name="book-date" aria-label="Коли куплено" max={format(new Date(), "yyyy-MM-dd")} value={date} onChange={(e) => setDate(e.target.value)} />
              ) : (
                <SheetTextButton type="button" aria-label="Вказати, коли куплено" onClick={() => setDate(format(new Date(), "yyyy-MM-dd"))}>
                  Вказати
                </SheetTextButton>
              )
            }
          />
        </Group>
        {parseMinor(price) > 0 && <Segmented label="Валюта" value={currency} onChange={setCurrency} options={CURRENCY_CHOICES} />}
        {picture && <Picture src={picture} alt="Обкладинка" />}
        <div>
          <Group>
            <Row onClick={() => photoInput.current?.click()} leading={<HiOutlinePhoto size={22} color="var(--m-accent)" aria-hidden="true" />} title={picture ? "Інше фото обкладинки" : "Фото обкладинки"} />
            {picture && (
              <Row
                onClick={() => {
                  setPhoto(null);
                  setNoPhoto(true);
                }}
                leading={<HiOutlineTrash size={22} color="var(--m-danger)" aria-hidden="true" />}
                title="Прибрати фото"
              />
            )}
          </Group>
          {!picture && !book && hint?.cover && <Footnote>Обкладинку візьмемо з каталогу.</Footnote>}
        </div>
        <input
          ref={photoInput}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void compressImage(file).then(setPhoto);
          }}
        />
        <ConfirmSheet
          open={picker === "language"}
          onOpenChange={(open) => !open && setPicker(null)}
          message="Якою мовою книжка"
          actions={LANGUAGES.map((l) => ({ label: l.value === language ? `✓ ${l.label}` : l.label, onSelect: () => setLanguage(l.value) }))}
        />
        <ConfirmSheet
          open={picker === "shelf"}
          onOpenChange={(open) => !open && setPicker(null)}
          message="На якій полиці"
          actions={shelves.map((s) => ({ label: s, onSelect: () => setShelf(s) }))}
        />
        <ConfirmSheet
          open={picker === "owner"}
          onOpenChange={(open) => !open && setPicker(null)}
          message="Чия це книжка"
          actions={[{ id: "", name: "Спільна" }, ...members].map((m) => ({
            label: `${m.id === owner ? "✓ " : ""}${m.name}${m.id && m.id === user?.id ? " (я)" : ""}`,
            onSelect: () => setOwner(m.id),
          }))}
        />
      </Sheet>
      {scanning && (
        <Scanner
          onClose={() => setScanning(false)}
          onFound={(code) => {
            setIsbn(code);
            setScanning(false);
          }}
        />
      )}
    </>
  );
}
