import { useState } from "react";
import { useSearchParams } from "react-router-dom";

import { useAdminUsers, useEndSessions, usePasswordLink, useSetAccess, useSetBlocked } from "../../hooks/Admin/useAdminUsers";
import { useDebounce } from "../../hooks/useDebounce";
import { useIsMobile } from "../../hooks/useIsMobile";
import { usePageTitle } from "../../hooks/usePageTitle";
import { useUserRole } from "../../hooks/useUserRole";
import { plural } from "../../mobile/plural";
import { ConfirmSheet } from "../../mobile/ui/ConfirmSheet";
import { Empty } from "../../mobile/ui/Empty";
import { Footnote } from "../../mobile/ui/Field";
import { Group, Meta, Row, Section } from "../../mobile/ui/Group";
import { DetailHero } from "../../mobile/ui/Page";
import { LargeTitle } from "../../mobile/ui/Screen";
import { SearchField } from "../../mobile/ui/SearchField";
import { Sheet, SheetTextButton } from "../../mobile/ui/Sheet";
import type { AdminUser } from "../../services/apiAdminUsers";
import { AdminScreen, ListAndDetail, Loading, LoadProblem, Pager, Panel } from "./AdminScreen";
import { UserData } from "./UserData";
import { KeyBox } from "../../views/mobile/Settings/KeyBox";

// Користувачі: список із пошуком, поруч (на телефоні — у панелі) сам акаунт і
// все, що з ним можна зробити.

const statusOf = (user: AdminUser) => (!user.is_active ? "Заблоковано" : user.is_platform_admin ? "Адмін-панель" : "");

export default function AdminUsers() {
  usePageTitle("Користувачі");
  const isMobile = useIsMobile();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const search = useDebounce(query.trim(), 300);
  const { data, isLoading, isError, refetch } = useAdminUsers(page, search);

  if (isError && !data) return <LoadProblem onRetry={refetch} />;

  const users = data?.users ?? [];
  const openId = params.get("user");
  // На ПК права частина не буває порожня: без вибору показуємо першого.
  const opened = users.find((u) => u.id === openId) ?? (isMobile ? undefined : users[0]);
  const open = (id: string | null) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (id) next.set("user", id);
        else next.delete("user");
        return next;
      },
      { replace: true },
    );

  const list = (
    <>
      <LargeTitle
        title="Користувачі"
        subtitle={data ? `${data.total} ${plural(data.total, "акаунт", "акаунти", "акаунтів")}` : undefined}
      />
      <SearchField
        value={query}
        onChange={(value) => {
          setQuery(value);
          setPage(0);
        }}
        label="Пошук користувача"
        placeholder="Імʼя або email…"
      />
      {isLoading ? (
        <Loading />
      ) : users.length === 0 ? (
        <Empty>Нікого не знайдено.</Empty>
      ) : (
        <Group>
          {users.map((user) => (
            <Row
              key={user.id}
              onClick={() => open(user.id)}
              current={!isMobile && user.id === opened?.id}
              title={user.name || user.email}
              subtitle={user.email}
              trailing={statusOf(user) && <Meta>{statusOf(user)}</Meta>}
              chevron={isMobile}
            />
          ))}
        </Group>
      )}
      {data && <Pager page={page} total={data.total} onPage={setPage} />}
    </>
  );

  if (isMobile) {
    return (
      <AdminScreen>
        {list}
        <Sheet
          open={!!opened}
          onOpenChange={(next) => !next && open(null)}
          title="Користувач"
          hideCancel
          trailing={
            <SheetTextButton type="button" $bold onClick={() => open(null)}>
              Готово
            </SheetTextButton>
          }
        >
          {opened && <Account key={opened.id} user={opened} />}
        </Sheet>
      </AdminScreen>
    );
  }

  return (
    <AdminScreen>
      <ListAndDetail $wideList>
        <Panel>{list}</Panel>
        {opened && (
          <Panel>
            <Account key={opened.id} user={opened} />
          </Panel>
        )}
      </ListAndDetail>
    </AdminScreen>
  );
}

type Ask = "password" | "block" | "sessions" | "access" | null;

function Account({ user }: { user: AdminUser }) {
  const { user: me } = useUserRole();
  const block = useSetBlocked();
  const access = useSetAccess();
  const sessions = useEndSessions();
  const password = usePasswordLink();
  const [ask, setAsk] = useState<Ask>(null);
  const [showData, setShowData] = useState(false);
  const isMe = me?.id === user.id;
  const busy = block.isPending || access.isPending || sessions.isPending || password.isPending;
  const name = user.name || user.email;

  const danger = (text: string) => <span style={{ color: "var(--m-danger)" }}>{text}</span>;
  const questions = {
    block: user.is_active
      ? {
          message: `Заблокувати «${name}»? Вхід закриється одразу на всіх пристроях. Дані сімʼї залишаться.`,
          label: "Заблокувати",
          destructive: true,
          run: () => block.mutate({ id: user.id, on: true }),
        }
      : {
          message: `Розблокувати «${name}»?`,
          label: "Розблокувати",
          destructive: false,
          run: () => block.mutate({ id: user.id, on: false }),
        },
    password: {
      message: `Створити для «${name}» посилання на новий пароль? Хто його відкриє, зможе змінити пароль, тож передайте лише цій людині. Діє добу й один раз.`,
      label: "Створити посилання",
      destructive: false,
      run: () => password.mutate(user.id),
    },
    sessions: {
      message: isMe
        ? "Завершити всі ваші сеанси? Доведеться увійти знову і на цьому пристрої."
        : `Завершити сеанси «${name}»? На всіх пристроях доведеться увійти знову.`,
      label: "Завершити сеанси",
      destructive: true,
      run: () => sessions.mutate(user.id),
    },
    access: user.is_platform_admin
      ? {
          message: `Забрати в «${name}» доступ до адмін-панелі?`,
          label: "Забрати доступ",
          destructive: true,
          run: () => access.mutate({ id: user.id, on: false }),
        }
      : {
          message: `Надати «${name}» доступ до адмін-панелі? З ним можна блокувати людей, змінювати довідники всіх сімей і закривати застосунок.`,
          label: "Надати доступ",
          destructive: true,
          run: () => access.mutate({ id: user.id, on: true }),
        },
  };
  const question = ask && questions[ask];

  return (
    <>
      <DetailHero title={name} meta={user.email} />
      <Group>
        <Row title="Сімʼя" trailing={<Meta>{user.family?.name || "Немає"}</Meta>} />
        <Row
          title="Реєстрація"
          trailing={
            <Meta>
              {new Date(user.created_at).toLocaleDateString("uk-UA", { day: "numeric", month: "long", year: "numeric" })}
            </Meta>
          }
        />
        <Row title="Вхід" trailing={<Meta>{user.is_active ? "Відкрито" : "Заблоковано"}</Meta>} />
        <Row title="Адмін-панель" trailing={<Meta>{user.is_platform_admin ? "Має доступ" : "Немає доступу"}</Meta>} />
      </Group>
      <Section title="Дії">
        <Group>
          {!isMe && user.is_active && <Row onClick={() => setAsk("password")} disabled={busy} title="Посилання на новий пароль" />}
          <Row onClick={() => setAsk("sessions")} disabled={busy} title="Завершити сеанси" />
          {!isMe && (
            <Row
              onClick={() => setAsk("block")}
              disabled={busy}
              title={user.is_active ? danger("Заблокувати акаунт") : "Розблокувати акаунт"}
            />
          )}
          {!isMe && (
            <Row
              onClick={() => setAsk("access")}
              disabled={busy}
              title={user.is_platform_admin ? danger("Забрати доступ до адмін-панелі") : "Надати доступ до адмін-панелі"}
            />
          )}
        </Group>
        {typeof password.data === "string" && <KeyBox label="Посилання на новий пароль" value={password.data} copied="Посилання скопійовано" />}
        {isMe && <Footnote>Це ваш акаунт: заблокувати себе чи забрати власний доступ не можна.</Footnote>}
      </Section>
      <Group>
        <Row onClick={() => setShowData((on) => !on)} expanded={showData} title="Керувати даними" />
      </Group>
      {showData && <UserData userId={user.id} />}
      <ConfirmSheet
        open={!!ask}
        onOpenChange={(next) => !next && setAsk(null)}
        message={question?.message ?? ""}
        actions={question ? [{ label: question.label, destructive: question.destructive, onSelect: question.run }] : []}
      />
    </>
  );
}
