import { useState } from "react";
import { useNavigate } from "react-router-dom";
import styled from "styled-components";
import {
  HiOutlineBuildingStorefront,
  HiOutlineBuildingLibrary,
  HiOutlineClipboardDocumentCheck,
  HiOutlineFolder,
  HiOutlineReceiptPercent,
  HiOutlineArrowsRightLeft,
  HiOutlineUsers,
} from "react-icons/hi2";

import { Column, Columns } from "../../desktop/Board";
import { useAdminOverview, useSetMaintenance } from "../../hooks/Admin/useAdminOverview";
import { useAdminUsers, useAudit } from "../../hooks/Admin/useAdminUsers";
import { useIsMobile } from "../../hooks/useIsMobile";
import { usePageTitle } from "../../hooks/usePageTitle";
import { useUserRole } from "../../hooks/useUserRole";
import { plural } from "../../mobile/plural";
import { ConfirmSheet } from "../../mobile/ui/ConfirmSheet";
import { Footnote, Switch } from "../../mobile/ui/Field";
import { Group, Meta, Row, Section, SectionAction } from "../../mobile/ui/Group";
import { LargeTitle } from "../../mobile/ui/Screen";
import { Tile } from "../../mobile/ui/Tile";
import { AdminScreen, Loading, LoadProblem, Panel } from "./AdminScreen";
import { dayTitle } from "./audit";
import { AuditRow } from "./AuditRow";

// Стан системи: скільки всього, що не працює, технічні роботи, у кого є доступ.

const Figures = styled.dl`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
  gap: 20px 16px;
  margin: 0;

  dt {
    font-size: 14px;
    color: var(--m-label-2);
  }

  dd {
    margin: 2px 0 0;
    font-size: 28px;
    line-height: 1.15;
    font-weight: 650;
    letter-spacing: -0.03em;
  }

  small {
    display: block;
    margin-top: 2px;
    font-size: 13px;
    font-weight: 400;
    letter-spacing: 0;
    color: var(--m-label-2);
  }
`;

const number = (value: number) => value.toLocaleString("uk-UA");

const SECTIONS = [
  { to: "/admin/users", label: "Користувачі", icon: <HiOutlineUsers size={18} /> },
  { to: "/admin/categories", label: "Категорії", icon: <HiOutlineFolder size={18} /> },
  { to: "/admin/counterparties", label: "Контрагенти", icon: <HiOutlineBuildingStorefront size={18} /> },
  { to: "/admin/banks", label: "Банки", icon: <HiOutlineBuildingLibrary size={18} /> },
  { to: "/admin/places", label: "Біржі й брокери", icon: <HiOutlineArrowsRightLeft size={18} /> },
  { to: "/admin/audit", label: "Журнал", icon: <HiOutlineClipboardDocumentCheck size={18} /> },
];

export default function AdminOverview() {
  usePageTitle("Адмін-панель");
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const { user } = useUserRole();
  const { data: stats, isLoading, isError, refetch } = useAdminOverview();
  const { data: people } = useAdminUsers();
  const { data: audit } = useAudit(0, "", 5);
  const maintenance = useSetMaintenance();
  const [confirm, setConfirm] = useState(false);

  if (isError && !stats) return <LoadProblem onRetry={refetch} />;

  const on = !!stats?.maintenance_mode;
  const receipts = stats?.inbox_parse_errors ?? 0;
  const silent = stats?.failed_monobank ?? 0;

  const figures = stats && (
    <Figures>
      <div>
        <dt>Користувачі</dt>
        <dd>
          {number(stats.total_users)}
          <small>{stats.new_users_7_days > 0 ? `+${number(stats.new_users_7_days)} за 7 днів` : "нових за 7 днів немає"}</small>
        </dd>
      </div>
      <div>
        <dt>Сімʼї</dt>
        <dd>{number(stats.total_families)}</dd>
      </div>
      <div>
        <dt>Операції</dt>
        <dd>{number(stats.total_transactions)}</dd>
      </div>
      <div>
        <dt>Чеки</dt>
        <dd>{number(stats.total_inbox_entries)}</dd>
      </div>
    </Figures>
  );

  const attention = stats && (
    <Section title="Потребує уваги">
      {receipts === 0 && silent === 0 ? (
        <Footnote style={{ margin: 0 }}>Усе гаразд: чеки розпізнаються, Monobank оновлюється.</Footnote>
      ) : (
        <Group>
          {receipts > 0 && (
            <Row
              leading={<Tile icon={<HiOutlineReceiptPercent size={18} />} tint="orange" />}
              title={`${number(receipts)} ${plural(receipts, "чек чекає", "чеки чекають", "чеків чекають")} перевірки`}
              subtitle="Застосунок не розпізнав їх сам. Розбирають власники у своїх «Чеках»."
              wrapSubtitle
            />
          )}
          {silent > 0 && (
            <Row
              leading={<Tile icon={<HiOutlineBuildingLibrary size={18} />} tint="orange" />}
              title={`Monobank мовчить: ${number(silent)} ${plural(silent, "підключення", "підключення", "підключень")}`}
              subtitle="Понад добу без оновлень. Найчастіше протермінувався токен."
              wrapSubtitle
            />
          )}
        </Group>
      )}
    </Section>
  );

  const works = stats && (
    <Section title="Технічні роботи">
      <Group>
        <Row
          title={on ? "Застосунок закрито для всіх, крім адмінів" : "Застосунок працює для всіх"}
          trailing={
            <Switch
              label="Технічні роботи"
              checked={on}
              disabled={maintenance.isPending}
              onChange={() => setConfirm(true)}
            />
          }
        />
      </Group>
      <Footnote>
        Якщо вийдете з акаунта під час робіт, вхід для адміна: <span translate="no">/login?admin=true</span>
      </Footnote>
    </Section>
  );

  const access = people && (
    <Section title="Хто має доступ" action={<SectionAction to="/admin/users">Користувачі</SectionAction>}>
      <Group>
        {people.admins.map((a) => (
          <Row
            key={a.id}
            title={a.name}
            subtitle={a.email}
            trailing={<Meta>{a.id === user?.id ? "Це ви" : a.is_active ? "" : "Заблоковано"}</Meta>}
          />
        ))}
      </Group>
      <Footnote>Панель бачать лише ці акаунти. Роль у сімʼї, навіть «CEO», доступу не дає.</Footnote>
    </Section>
  );

  const recent = audit && audit.logs.length > 0 && (
    <Section title="Останні події" action={<SectionAction to="/admin/audit">Журнал</SectionAction>}>
      <Group>
        {audit.logs.map((log) => (
          <AuditRow key={log.id} log={log} when={dayTitle(new Date(log.created_at))} />
        ))}
      </Group>
    </Section>
  );

  const head = <LargeTitle title="Стан системи" />;

  return (
    <AdminScreen back={{ label: "Ще", onBack: () => navigate("/more") }}>
      {isMobile ? (
        <>
          {head}
          {isLoading ? <Loading /> : figures}
          {attention}
          <Section title="Розділи">
            <Group>
              {SECTIONS.map((s) => (
                <Row key={s.to} to={s.to} leading={<Tile icon={s.icon} />} title={s.label} chevron />
              ))}
            </Group>
          </Section>
          {works}
          {access}
          {recent}
        </>
      ) : (
        <Columns>
          <Column>
            <Panel>
              {head}
              {isLoading ? <Loading /> : figures}
            </Panel>
            {attention && <Panel>{attention}</Panel>}
            {recent && <Panel>{recent}</Panel>}
          </Column>
          <Column>
            {works && <Panel>{works}</Panel>}
            {access && <Panel>{access}</Panel>}
          </Column>
        </Columns>
      )}
      <ConfirmSheet
        open={confirm}
        onOpenChange={setConfirm}
        message={
          on
            ? "Відкрити застосунок для всіх?"
            : "Закрити застосунок на технічні роботи? Усі, крім адмінів, побачать заставку й не зможуть нічого робити, доки не вимкнете."
        }
        actions={[
          { label: on ? "Відкрити" : "Закрити на роботи", destructive: !on, onSelect: () => maintenance.mutate(!on) },
        ]}
      />
    </AdminScreen>
  );
}
