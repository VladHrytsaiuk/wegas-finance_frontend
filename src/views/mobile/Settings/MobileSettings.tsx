import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  HiOutlineArrowDownTray,
  HiOutlineArrowRightOnRectangle,
  HiOutlineBell,
  HiOutlineClock,
  HiOutlineCog6Tooth,
  HiOutlineKey,
  HiOutlinePuzzlePiece,
  HiOutlineQuestionMarkCircle,
  HiOutlineRectangleGroup,
  HiOutlineShieldCheck,
  HiOutlineTag,
  HiOutlineTrash,
  HiOutlineUserGroup,
  HiOutlineUsers,
} from "react-icons/hi2";
import { useNavigate } from "react-router-dom";
import styled from "styled-components";

import { useWorkspace } from "../../../context/WorkspaceContext";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { useOnboarding } from "../Onboarding/state";
import { useTrusted } from "../../../hooks/useTrusted";
import { useSettingsLayout } from "../../../hooks/Settings/useSettingsLayout";
import { getMeApi, getUsersApi } from "../../../services/apiUsers";
import { useOutbox } from "../../../offline/outbox";
import { plural } from "../../../mobile/plural";
import { ConfirmSheet } from "../../../mobile/ui/ConfirmSheet";
import { Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { NavBar } from "../../../mobile/ui/NavBar";
import { LargeTitle } from "../../../mobile/ui/Screen";
import { AvatarFace } from "../../../mobile/ui/Avatar";
import { Tile } from "../../../mobile/ui/Tile";
import { DeletionNotice } from "./DeleteAccount";
import { Page, Body } from "../../../mobile/ui/Page";

// Налаштування: профіль зверху, далі розділи. Кожен розділ — окремий екран.

const Avatar = styled.span`
  width: 56px;
  height: 56px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border-radius: 50%;
  font-size: 24px;
  font-weight: 600;
  color: var(--m-on-accent);
  background: var(--m-accent);
`;

const icon = (node: ReactNode) => <Tile icon={node} tint="gray" size={30} />;

const ROLE_LABEL: Record<string, string> = {
  admin: "CEO сім'ї",
  member: "Акціонер",
  child: "Стартапер",
};

function MobileSettings() {
  usePageTitle("Налаштування");
  const navigate = useNavigate();
  const { mode } = useWorkspace();
  const { actions } = useSettingsLayout();
  const [logoutOpen, setLogoutOpen] = useState(false);
  const waiting = useOutbox().length;
  const onboarding = useOnboarding();

  const { data: me } = useQuery({ queryKey: ["me"], queryFn: getMeApi });
  const { data: users = [] } = useQuery({ queryKey: ["users"], queryFn: getUsersApi });
  const members = Array.isArray(users) ? users.length : 0;
  // Довірити можна лише іншому дорослому: без нього рядок зайвий.
  const isAdult = (role?: string) => role !== "child";
  const canTrust = !!me && isAdult(me.role_id) && Array.isArray(users) && users.some((u) => u.id !== me.id && isAdult(u.role_id));
  const { data: trusted } = useTrusted(canTrust);

  return (
    <Page>
      <NavBar backLabel="Ще" onBack={() => navigate(mode === "investments" ? "/investments/more" : "/more")} />
      <Body>
        <LargeTitle title="Налаштування" />
        <DeletionNotice me={me} />

        <Group>
          <Row
            to="/settings/profile"
            leading={<Avatar aria-hidden="true"><AvatarFace person={me} /></Avatar>}
            title={me?.name || "Профіль"}
            subtitle={me?.email ? `${me.email}${me.role_id ? ` · ${ROLE_LABEL[me.role_id] ?? ""}` : ""}` : undefined}
            chevron
          />
        </Group>

        <Group>
          <Row
            to="/settings/users"
            leading={icon(<HiOutlineUserGroup size={18} />)}
            title="Родина"
            trailing={members > 0 ? <Meta>{members}</Meta> : undefined}
            chevron
          />
          {canTrust && trusted && (
            <Row
              to="/settings/trusted"
              leading={icon(<HiOutlineKey size={18} />)}
              title="Довірений доступ"
              trailing={trusted.given.some((t) => t.state === "waiting") ? <Meta>Є запит</Meta> : undefined}
              chevron
            />
          )}
          <Row
            to="/settings/notifications"
            leading={icon(<HiOutlineBell size={18} />)}
            title="Сповіщення"
            chevron
          />
          <Row
            to="/settings/integrations"
            leading={icon(<HiOutlinePuzzlePiece size={18} />)}
            title="Інтеграції"
            trailing={<Meta>Банк, Telegram</Meta>}
            chevron
          />
        </Group>

        <Section caption="Довідники">
          <Group>
            <Row
              to="/settings/categories"
              leading={icon(<HiOutlineRectangleGroup size={18} />)}
              title="Категорії"
              chevron
            />
            <Row
              to="/settings/tags"
              leading={icon(<HiOutlineTag size={18} />)}
              title="Теги"
              chevron
            />
            <Row
              to="/settings/counterparties"
              leading={icon(<HiOutlineUsers size={18} />)}
              title="Контрагенти"
              chevron
            />
          </Group>
        </Section>

        <Group>
          <Row
            to="/settings/export"
            leading={icon(<HiOutlineArrowDownTray size={18} />)}
            title="Експорт і резервна копія"
            chevron
          />
          <Row
            to="/settings/history"
            leading={icon(<HiOutlineClock size={18} />)}
            title="Історія змін"
            chevron
          />
          <Row
            to="/settings/trash"
            leading={icon(<HiOutlineTrash size={18} />)}
            title="Кошик"
            chevron
          />
          <Row
            to="/settings/general"
            leading={icon(<HiOutlineCog6Tooth size={18} />)}
            title="Загальні"
            trailing={<Meta>Тема, валюта</Meta>}
            chevron
          />
          <Row
            to="/settings/security"
            leading={icon(<HiOutlineShieldCheck size={18} />)}
            title="Безпека"
            chevron
          />
        </Group>

        <Group>
          <Row
            onClick={() => {
              onboarding.restart();
              navigate("/dashboard");
            }}
            leading={icon(<HiOutlineQuestionMarkCircle size={18} />)}
            title="Як тут усе працює"
            chevron
          />
        </Group>

        <Group>
          <Row
            onClick={() => setLogoutOpen(true)}
            leading={icon(<HiOutlineArrowRightOnRectangle size={18} />)}
            title={<span style={{ color: "var(--m-danger)" }}>Вийти</span>}
          />
        </Group>
      </Body>

      <ConfirmSheet
        open={logoutOpen}
        onOpenChange={setLogoutOpen}
        message={
          waiting
            ? `Вийти з акаунта? ${waiting} ${plural(waiting, "запис", "записи", "записів")} ще не надіслано: ${waiting === 1 ? "він лишиться" : "вони лишаться"} на цьому пристрої до вашого наступного входу.`
            : "Вийти з акаунта?"
        }
        actions={[{ label: "Вийти", destructive: true, onSelect: actions.handleLogout }]}
      />
    </Page>
  );
}

export default MobileSettings;
