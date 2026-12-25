import {
  HiOutlineArrowsRightLeft,
  HiOutlineBuildingLibrary,
  HiOutlineBuildingStorefront,
  HiOutlineClipboardDocumentCheck,
  HiOutlineFolder,
  HiOutlineScale,
  HiOutlineShieldCheck,
  HiOutlineUsers,
} from "react-icons/hi2";
import styled from "styled-components";

import { GroupTitle, Item } from "../desktop/menuItem";

// Меню адмін-панелі на ПК.

const Soon = styled.span`
  display: flex;
  align-items: center;
  gap: 10px;
  height: 36px;
  padding: 0 10px;
  color: var(--m-label-2);
  white-space: nowrap;

  svg {
    flex-shrink: 0;
    width: 19px;
    height: 19px;
  }
`;

const ITEMS = [
  { to: "/admin", label: "Стан системи", icon: HiOutlineShieldCheck, end: true },
  { to: "/admin/users", label: "Користувачі", icon: HiOutlineUsers },
  { to: "/admin/categories", label: "Категорії", icon: HiOutlineFolder },
  { to: "/admin/counterparties", label: "Контрагенти", icon: HiOutlineBuildingStorefront },
  { to: "/admin/banks", label: "Банки", icon: HiOutlineBuildingLibrary },
  { to: "/admin/places", label: "Біржі й брокери", icon: HiOutlineArrowsRightLeft },
  { to: "/admin/audit", label: "Журнал", icon: HiOutlineClipboardDocumentCheck },
];

const LATER = [
  { label: "Одиниці виміру", icon: HiOutlineScale },
];

export function AdminNav({ isCollapsed }: { isCollapsed: boolean }) {
  return (
    <>
      <GroupTitle $narrow={isCollapsed} style={{ marginTop: 0 }}>
        Адмін-панель
      </GroupTitle>
      {ITEMS.map(({ to, label, icon: Icon, end }) => (
        <Item key={to} to={to} end={end} {...(isCollapsed && { title: label, "aria-label": label })}>
          <Icon aria-hidden="true" />
          {!isCollapsed && label}
        </Item>
      ))}
      <GroupTitle $narrow={isCollapsed}>Незабаром</GroupTitle>
      {LATER.map(({ label, icon: Icon }) => (
        <Soon key={label} title={`${label}, незабаром`}>
          <Icon aria-hidden="true" />
          {!isCollapsed && label}
        </Soon>
      ))}
    </>
  );
}
