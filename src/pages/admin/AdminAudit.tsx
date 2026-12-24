import { useState } from "react";
import { useSearchParams } from "react-router-dom";

import { useAudit } from "../../hooks/Admin/useAdminUsers";
import { usePageTitle } from "../../hooks/usePageTitle";
import { Empty } from "../../mobile/ui/Empty";
import { Group, Meta, Row, Section } from "../../mobile/ui/Group";
import { LargeTitle } from "../../mobile/ui/Screen";
import { Segmented } from "../../mobile/ui/Segmented";
import { Sheet, SheetTextButton } from "../../mobile/ui/Sheet";
import type { AuditLog } from "../../services/apiAdminUsers";
import { AdminScreen, Loading, LoadProblem, Pager, Panel } from "./AdminScreen";
import { auditFields, auditMoment, auditTitle, byDay } from "./audit";
import { AuditRow } from "./AuditRow";

// Журнал: хто зареєструвався, увійшов чи не зміг увійти, що змінив адмін.
// Дані сімей (операції, суми) сюди не потрапляють. Подробиці — по кліку.

const KINDS: { value: "all" | "accounts" | "admin"; label: string }[] = [
  { value: "all", label: "Усе" },
  { value: "accounts", label: "Акаунти" },
  { value: "admin", label: "Адмін" },
];
const EMPTY = {
  all: "Подій ще не було.",
  accounts: "Тут зʼявляться реєстрації, входи й зміни складу сімей.",
  admin: "Тут зʼявиться все, що змінять в адмін-панелі.",
};

export default function AdminAudit() {
  usePageTitle("Журнал");
  const [params, setParams] = useSearchParams();
  const page = Math.max(0, (Number.parseInt(params.get("page") ?? "", 10) || 1) - 1);
  const kind = KINDS.find((k) => k.value === params.get("kind"))?.value ?? "all";
  const { data, isLoading, isError, refetch } = useAudit(page, kind === "all" ? "" : kind);
  // Інший фільтр — інший список, тож сторінка починається спочатку.
  const go = (nextKind: typeof kind, nextPage = 0) =>
    setParams(
      { ...(nextKind !== "all" && { kind: nextKind }), ...(nextPage > 0 && { page: String(nextPage + 1) }) },
      { replace: true },
    );
  const [opened, setOpened] = useState<AuditLog | null>(null);

  if (isError && !data) return <LoadProblem onRetry={refetch} />;

  return (
    <AdminScreen>
      <Panel>
        <LargeTitle title="Журнал" subtitle="Акаунти й дії адміна, найновіше зверху" />
        <Segmented label="Які події" options={KINDS} value={kind} onChange={(next) => go(next)} />
        {isLoading || !data ? (
          <Loading />
        ) : data.logs.length === 0 ? (
          <Empty>{data.total > 0 ? "На цій сторінці записів немає." : EMPTY[kind]}</Empty>
        ) : (
          byDay(data.logs).map((day) => (
            <Section key={day.title} title={day.title}>
              <Group>
                {day.logs.map((log) => (
                  <AuditRow key={log.id} log={log} onClick={() => setOpened(log)} />
                ))}
              </Group>
            </Section>
          ))
        )}
        {data && <Pager page={page} total={data.total} onPage={(next) => go(kind, next)} />}
      </Panel>
      {opened && <AuditSheet log={opened} onClose={() => setOpened(null)} />}
    </AdminScreen>
  );
}

function AuditSheet({ log, onClose }: { log: AuditLog; onClose: () => void }) {
  const [open, setOpen] = useState(true);
  const close = () => {
    setOpen(false);
    window.setTimeout(onClose, 200);
  };
  const facts = [
    { label: log.entity_type === "user" ? "Людина" : "Обʼєкт", value: log.entity_name },
    // Коли людина зробила це сама, двічі її не називаємо.
    { label: "Хто змінив", value: log.entity_id === log.admin_id ? "" : log.admin?.email },
    { label: "Коли", value: auditMoment(log.created_at) },
    { label: "IP-адреса", value: log.ip_address },
  ].filter((fact) => fact.value);
  const fields = auditFields(log);
  const rows = (list: { label: string; value: string }[]) =>
    list.map((fact) => <Row key={fact.label} title={fact.label} trailing={<Meta>{fact.value}</Meta>} />);

  return (
    <Sheet
      open={open}
      onOpenChange={(next) => !next && close()}
      title="Запис журналу"
      hideCancel
      trailing={
        <SheetTextButton type="button" $bold onClick={close}>
          Готово
        </SheetTextButton>
      }
    >
      <Section title={auditTitle(log)}>
        <Group>{rows(facts)}</Group>
      </Section>
      {fields.length > 0 && (
        <Section title="Подробиці">
          <Group>{rows(fields)}</Group>
        </Section>
      )}
    </Sheet>
  );
}
