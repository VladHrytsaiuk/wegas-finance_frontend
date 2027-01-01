import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import { HiOutlineHome } from "react-icons/hi2";
import styled from "styled-components";

import { useSettings } from "../../../context/SettingsContext";
import { useBookAction, useBooks } from "../../../hooks/useBooks";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { useUserRole } from "../../../hooks/useUserRole";
import { Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { ScreenState } from "../../../mobile/ui/Loader";
import { deleteIcon, editIcon } from "../../../mobile/ui/menuIcons";
import { MoreMenu } from "../../../mobile/ui/MoreMenu";
import { NavBar } from "../../../mobile/ui/NavBar";
import { Body, Page } from "../../../mobile/ui/Page";
import { PhotoViewer } from "../../../mobile/ui/PhotoViewer";
import { deleteBookApi, returnBookApi } from "../../../services/apiBooks";
import { getUsersApi } from "../../../services/apiUsers";
import { formatMoney, getUploadedFileUrl } from "../../../utils/helpers";
import { dateLabel } from "../Assets/assets";
import { bookDay, languageLabel, THEIR_STATUS } from "./books";
import { BookSheet } from "./BookSheet";
import { Cover } from "./Cover";
import { LendSheet } from "./LendSheet";
import { MyReading } from "./Reading";

const Head = styled.div`
  display: flex;
  align-items: center;
  gap: 16px;

  h1 {
    margin: 0;
    font-size: 24px;
    line-height: 1.2;
    font-weight: 700;
    letter-spacing: -0.02em;
    text-wrap: balance;
    overflow-wrap: anywhere;
  }

  p {
    margin: 4px 0 0;
    font-size: 16px;
    color: var(--m-label-2);
  }
`;

const CoverButton = styled.button`
  flex: 0 0 auto;
  padding: 0;
  border: none;
  background: none;
  cursor: pointer;
`;

export default function MobileBook() {
  const { bookId = "" } = useParams();
  const navigate = useNavigate();
  const { language } = useSettings();
  const { user } = useUserRole();
  const { data, isLoading } = useBooks();
  const { data: users = [] } = useQuery({ queryKey: ["users"], queryFn: getUsersApi });
  const [editing, setEditing] = useState(false);
  const [lending, setLending] = useState(false);
  const [viewer, setViewer] = useState(false);
  const book = data?.find((b) => b.id === bookId);
  usePageTitle(book?.title ?? "Книжка");
  const back = () => navigate("/assets/books");
  const remove = useBookAction("Книжку видалено", () => navigate("/assets/books", { replace: true }));
  const giveBack = useBookAction("Книжка вдома");

  if (!book)
    return (
      <Page>
        <NavBar backLabel="Книги" onBack={back} />
        <ScreenState detail loading={isLoading}>
          Книжку не знайдено
        </ScreenState>
      </Page>
    );

  const photo = getUploadedFileUrl(book.photo);
  const others = book.readers.filter((r) => r.user_id !== user?.id && users.some((u) => u.id === r.user_id));
  const { loan } = book;
  const owner = users.find((u) => u.id === book.owner_id);

  return (
    <Page>
      <NavBar
        backLabel="Книги"
        onBack={back}
        trailing={
          book.can_edit && (
            <MoreMenu
              label="Дії з книжкою"
              disabled={remove.isPending}
              actions={[
                { label: "Змінити", icon: editIcon, onSelect: () => setEditing(true) },
                { label: "Видалити", icon: deleteIcon, destructive: true, confirm: `Видалити «${book.title}» з бібліотеки?`, onSelect: () => remove.mutate(() => deleteBookApi(book.id)) },
              ]}
            />
          )
        }
      />
      <Body>
        <Head>
          {photo ? (
            <CoverButton type="button" aria-label="Відкрити обкладинку" onClick={() => setViewer(true)}>
              <Cover book={book} width={104} />
            </CoverButton>
          ) : (
            <Cover book={book} width={80} />
          )}
          <div>
            <h1>{book.title}</h1>
            {book.author && <p>{book.author}</p>}
          </div>
        </Head>

        <MyReading book={book} userId={user?.id} />

        {(book.can_edit || loan) && (
          <Section title="Дати почитати">
            <Group>
              {loan ? (
                <>
                  <Row title={loan.person} subtitle={`Від ${bookDay(loan.given_at)}${loan.due_at ? `, повернути до ${bookDay(loan.due_at)}` : ""}`} wrapSubtitle />
                  {book.can_edit && (
                    <Row
                      onClick={giveBack.isPending ? undefined : () => giveBack.mutate(() => returnBookApi(book.id))}
                      leading={<HiOutlineHome size={22} color="var(--m-accent)" aria-hidden="true" />}
                      title={<span style={{ color: "var(--m-accent)" }}>Книжку повернули</span>}
                    />
                  )}
                </>
              ) : (
                <Row onClick={() => setLending(true)} title="Записати, кому дали" chevron />
              )}
            </Group>
          </Section>
        )}

        {others.length > 0 && (
          <Section title="У родині">
            <Group>
              {others.map((r) => (
                <Row
                  key={r.user_id}
                  title={users.find((u) => u.id === r.user_id)?.name}
                  subtitle={`${THEIR_STATUS[r.status]}${r.done_at ? ` ${dateLabel(new Date(`${r.done_at}T12:00`).getTime())}` : ""}`}
                  trailing={r.rating > 0 && <Meta>{r.rating} з 5</Meta>}
                />
              ))}
            </Group>
          </Section>
        )}

        <Section title="Про книжку">
          <Group>
            {users.length > 1 && <Row title="Чия" trailing={<Meta>{owner?.name ?? "Спільна"}</Meta>} />}
            <Row title="Полиця" trailing={<Meta>{book.shelf || "Не вказано"}</Meta>} />
            {book.language && <Row title="Мова" trailing={<Meta>{languageLabel(book.language)}</Meta>} />}
            {book.price > 0 && <Row title="Ціна" trailing={<Meta>{formatMoney(book.price, book.currency, language)}</Meta>} />}
            {book.purchase_date > 0 && <Row title="Куплено" trailing={<Meta>{dateLabel(book.purchase_date)}</Meta>} />}
            {book.purchase_transaction_id && <Row to={`/transactions/${book.purchase_transaction_id}`} title="Операція з чеком" chevron />}
            {book.isbn && <Row title="ISBN" trailing={<Meta>{book.isbn}</Meta>} />}
          </Group>
        </Section>
      </Body>
      {editing && <BookSheet book={book} onClose={() => setEditing(false)} />}
      {lending && <LendSheet book={book} onClose={() => setLending(false)} />}
      {viewer && photo && <PhotoViewer urls={[photo]} startIndex={0} onClose={() => setViewer(false)} />}
    </Page>
  );
}
