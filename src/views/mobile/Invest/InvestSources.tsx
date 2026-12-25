import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { HiOutlineAdjustmentsHorizontal, HiOutlineArrowPath, HiOutlineArrowUpTray, HiOutlineLinkSlash, HiOutlinePlusCircle } from "react-icons/hi2";
import toast from "react-hot-toast";
import styled from "styled-components";

import { alignApi, deleteConnectionApi, syncConnectionApi, type InvestConnectionView, type InvestImport } from "../../../services/apiInvest";
import { useIsMobile } from "../../../hooks/useIsMobile";
import { plural } from "../../../mobile/plural";
import { Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { MoreMenu } from "../../../mobile/ui/MoreMenu";
import { ActionButton, Actions } from "../../../mobile/ui/Page";
import { ServiceCard } from "../Settings/ServiceCard";
import { DataState } from "./DataState";
import { ConnectionSheet } from "./ConnectionSheet";
import { daysTo, SOURCE_NAME, timeText } from "./format";
import { BalancesList } from "./BalancesList";
import { InvestUpload } from "./lazySheets";
import { InvestScreen, Lazy } from "./layout";
import { InvestAccountTile, Lead } from "./parts";
import { showError, useConnections, useImports, usePortfolio, useRefreshInvest } from "./useInvest";

// Звідки беруться операції: файли та підключення. Програма лише читає.

const Cards = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

// eslint-disable-next-line react-refresh/only-export-components
export const IMPORT_STATUS: Record<InvestImport["status"], string> = {
  mapping: "Підкажіть, що в колонках",
  pending: "Чекає перегляду",
  committed: "Додано",
  undone: "Скасовано",
  discarded: "Відкинуто",
};

function ConnectionCard({ connection, onEdit }: { connection: InvestConnectionView; onEdit: () => void }) {
  const refresh = useRefreshInvest();
  const sync = useMutation({ mutationFn: () => syncConnectionApi(connection.id), onSuccess: () => refresh(), onError: showError("Не вдалося запустити оновлення") });
  const remove = useMutation({
    mutationFn: () => deleteConnectionApi(connection.id),
    onSuccess: async () => {
      await refresh();
      toast.success("Відключено");
    },
    onError: showError("Не вдалося відключити"),
  });
  const align = useMutation({
    mutationFn: ({ index, amount, currency }: { index: number; amount: string; currency: string }) => alignApi("connections", connection.id, { index, amount, currency }),
    onSuccess: async () => {
      await refresh();
      toast.success("Різницю записано");
    },
    onError: showError("Не вдалося записати різницю"),
  });

  const { syncing, last_error, last_success_at, pending_id, expires_on, source, hint } = connection;
  const wallet = ["btc", "eth", "tron"].includes(source);
  const days = expires_on ? daysTo(expires_on) : null;
  const expiring = days !== null && days <= 14;
  const wrong = (connection.balances ?? []).filter((b) => !b.ok);
  const warn = !!last_error || expiring;
  const text = last_error
    ? last_error
    : expiring
      ? days < 0
        ? "Строк токена минув. Створіть новий і вставте його тут."
        : `Токен діє ще ${days} ${plural(days, "день", "дні", "днів")}. Створіть новий заздалегідь.`
      : `${last_success_at ? `Оновлено ${timeText(last_success_at)}. ` : ""}${connection.auto_commit ? "Нові операції додаються самі, раз на день." : "Нові операції чекають на ваше підтвердження."}`;

  return (
    <ServiceCard
      tile={<InvestAccountTile account={{ kind: wallet ? "wallet" : source === "ibkr" ? "broker" : "exchange", institution: "" }} size={44} />}
      name={connection.account_name || SOURCE_NAME[source]}
      status={syncing ? "Оновлюється…" : last_error ? "Не вдалося оновити" : expiring ? "Потрібен новий токен" : `${SOURCE_NAME[source]}${hint ? `, ${hint}` : ""}`}
      tone={warn && !syncing ? "warn" : "on"}
      menu={
        <MoreMenu
          label={`Дії з підключенням ${connection.account_name}`}
          disabled={remove.isPending}
          actions={[
            { label: "Змінити", icon: <HiOutlineAdjustmentsHorizontal size={20} aria-hidden="true" />, onSelect: onEdit },
            {
              label: "Відключити",
              icon: <HiOutlineLinkSlash size={20} aria-hidden="true" />,
              destructive: true,
              confirm: "Ключ буде стерто, оновлення зупиниться. Уже додані операції залишаться.",
              onSelect: () => remove.mutate(),
            },
          ]}
        />
      }
    >
      <ServiceCard.Text $warn={warn && !syncing}>{syncing ? "Довга історія може читатися кілька хвилин. Сторінку можна закрити." : text}</ServiceCard.Text>
      {!syncing && wrong.length > 0 && !pending_id && (
        <BalancesList items={wrong} title="Залишки не збігаються" note="Можливо, частина історії старша за дату, з якої беремо операції. Різницю можна записати однією операцією." busy={align.isPending} onAlign={(b, amount, currency) => align.mutate({ index: b.index, amount, currency })} />
      )}
      <ServiceCard.Buttons>
        {pending_id && !syncing ? (
          <ActionButton as={Link} to={`/investments/sources/${pending_id}`} data-primary="" $primary style={{ textDecoration: "none" }}>
            Переглянути нові операції
          </ActionButton>
        ) : (
          <ActionButton disabled={syncing || sync.isPending} onClick={() => sync.mutate()}>
            <HiOutlineArrowPath size={18} aria-hidden="true" />
            {syncing ? "Оновлюється…" : "Оновити зараз"}
          </ActionButton>
        )}
      </ServiceCard.Buttons>
    </ServiceCard>
  );
}

export default function InvestSources() {
  const isMobile = useIsMobile();
  const [params, setParams] = useSearchParams();
  const wanted = params.get("connect");
  const { data: portfolio } = usePortfolio();
  const saved = useConnections();
  const connections = saved.data ?? [];
  const { data: imports = [] } = useImports();
  const [opened, setOpened] = useState<null | "upload" | "connect">(null);
  const [editing, setEditing] = useState<InvestConnectionView | null>(null);
  const [all, setAll] = useState(false);

  const accounts = portfolio?.accounts ?? [];
  const connecting = opened === "connect" || (!!wanted && !!portfolio);
  const close = () => {
    setOpened(null);
    setEditing(null);
    if (wanted) setParams({}, { replace: true });
  };
  const waiting = imports.filter((i) => i.status === "pending" || i.status === "mapping");
  const past = imports.filter((i) => !waiting.includes(i));
  const shown = all ? past : past.slice(0, 8);
  const importRow = (i: InvestImport) => (
    <Row
      key={i.id}
      to={`/investments/sources/${i.id}`}
      title={i.file_name || SOURCE_NAME[i.source] || "Файл"}
      subtitle={[i.account_name, timeText(i.created_at)].filter(Boolean).join(", ")}
      trailing={<Meta style={waiting.includes(i) ? { color: "var(--m-accent)" } : undefined}>{i.status === "committed" ? `${i.added} ${plural(i.added, "операція", "операції", "операцій")}` : IMPORT_STATUS[i.status]}</Meta>}
      chevron
    />
  );

  const history = past.length > 0 && (
    <Section key="history" title="Історія">
      <Group>
        {shown.map(importRow)}
        {past.length > shown.length && <Row onClick={() => setAll(true)} title={<span style={{ color: "var(--m-accent)" }}>Показати всі {past.length}</span>} />}
      </Group>
    </Section>
  );

  return (
    <InvestScreen title="Імпорт" side={[history]}>
      <Lead>Операції можна не вводити руками: завантажте файл або підключіть брокера, біржу чи гаманець. Програма лише читає, купити чи вивести щось вона не може.</Lead>
      <Actions>
        <ActionButton $primary onClick={() => setOpened("upload")}>
          <HiOutlineArrowUpTray size={20} aria-hidden="true" />
          {isMobile ? "Файл" : "Завантажити файл"}
        </ActionButton>
        <ActionButton onClick={() => setOpened("connect")}>
          <HiOutlinePlusCircle size={20} aria-hidden="true" />
          Підключити
        </ActionButton>
      </Actions>
      {saved.isError && !saved.data && <DataState query={saved} />}
      {waiting.length > 0 && (
        <Section title="Чекають на вас">
          <Group>{waiting.map(importRow)}</Group>
        </Section>
      )}
      {connections.length > 0 && (
        <Section title="Підключено">
          <Cards style={{ marginTop: 8 }}>
            {connections.map((c) => (
              <ConnectionCard key={c.id} connection={c} onEdit={() => setEditing(c)} />
            ))}
          </Cards>
        </Section>
      )}
      <Lazy>{opened === "upload" && <InvestUpload open onOpenChange={close} />}</Lazy>
      {(connecting || editing) && <ConnectionSheet accounts={accounts} taken={connections.map((c) => c.account_id)} accountId={wanted ?? undefined} connection={editing ?? undefined} onClose={close} />}
    </InvestScreen>
  );
}
