import { useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import styled from "styled-components";
import { useQuery } from "@tanstack/react-query";
import {
  HiOutlineHome,
  HiOutlineQueueList,
  HiOutlineCreditCard,
  HiOutlineEllipsisHorizontalCircle,
  HiPlus,
} from "react-icons/hi2";

import { AddSheet } from "../views/mobile/AddSheet/AddSheet";
import { ReceiptImportSheet } from "../views/mobile/Inbox/ReceiptImportSheet";
import { getInboxPendingCountApi } from "../services/apiInbox";

// Розділи, які відкриваються з «Ще»: на них підсвічуємо вкладку «Ще».
const MORE_SECTIONS = [
  "/more",
  "/statistics",
  "/goals",
  "/debts",
  "/shopping",
  "/wishlist",
  "/assets",
  "/utility",
  "/settings",
  "/admin",
];

const Bar = styled.nav`
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 900;
  display: flex;
  align-items: flex-start;
  height: calc(var(--m-tabbar-h) + env(safe-area-inset-bottom));
  padding: 5px 6px env(safe-area-inset-bottom);
  box-sizing: border-box;
  background: var(--m-tabbar-bg);
  border-top: 1px solid var(--m-tabbar-border);
  font-family: var(--m-font);
`;

const Tab = styled(NavLink)<{ $forceActive?: boolean }>`
  position: relative;
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  min-height: 48px;
  padding-top: 3px;
  border-radius: 10px;
  color: ${(p) => (p.$forceActive ? "var(--m-accent)" : "var(--m-label-2)")};
  text-decoration: none;

  &.active {
    color: var(--m-accent);
  }

  & svg {
    width: 25px;
    height: 25px;
  }
`;

const TabLabel = styled.span`
  font-size: 11px;
  font-weight: 550;
  letter-spacing: -0.01em;
`;

const Badge = styled.span`
  position: absolute;
  top: 0;
  left: calc(50% + 6px);
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  box-sizing: border-box;
  border-radius: 9px;
  background: #c4281c;
  color: #ffffff;
  font-size: 11px;
  font-weight: 600;
  line-height: 18px;
  text-align: center;
`;

const PlusSlot = styled.div`
  flex: 1;
  display: flex;
  justify-content: center;
`;

const PlusButton = styled.button`
  width: 52px;
  height: 46px;
  border: none;
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  color: var(--m-on-accent);
  background: var(--m-accent);

  &:active {
    opacity: 0.8;
  }

  & svg {
    width: 24px;
    height: 24px;
  }
`;

export function TabBar() {
  const { pathname } = useLocation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isReceiptImportOpen, setIsReceiptImportOpen] = useState(false);

  const { data: pendingInboxCount = 0 } = useQuery({
    queryKey: ["inbox", "pending-count"],
    queryFn: getInboxPendingCountApi,
    staleTime: 30 * 1000,
  });

  const isMoreSection = MORE_SECTIONS.some((path) => pathname.startsWith(path));
  const isOperations = pathname.startsWith("/inbox");

  return (
    <>
      <Bar aria-label="Основне меню" data-m-tabbar="">
        <Tab to="/dashboard">
          <HiOutlineHome aria-hidden="true" />
          <TabLabel>Огляд</TabLabel>
        </Tab>
        <Tab to="/transactions" $forceActive={isOperations}>
          <HiOutlineQueueList aria-hidden="true" />
          <TabLabel>Операції</TabLabel>
          {pendingInboxCount > 0 && (
            <Badge aria-label={`Чеків до розбору: ${pendingInboxCount}`}>
              {pendingInboxCount > 99 ? "99+" : pendingInboxCount}
            </Badge>
          )}
        </Tab>
        <PlusSlot>
          <PlusButton type="button" aria-label="Додати" onClick={() => setIsMenuOpen(true)}>
            <HiPlus aria-hidden="true" />
          </PlusButton>
        </PlusSlot>
        <Tab to="/accounts">
          <HiOutlineCreditCard aria-hidden="true" />
          <TabLabel>Рахунки</TabLabel>
        </Tab>
        <Tab to="/more" $forceActive={isMoreSection}>
          <HiOutlineEllipsisHorizontalCircle aria-hidden="true" />
          <TabLabel>Ще</TabLabel>
        </Tab>
      </Bar>

      <AddSheet
        open={isMenuOpen}
        onOpenChange={setIsMenuOpen}
        onOpenReceiptImport={() => setIsReceiptImportOpen(true)}
      />
      {isReceiptImportOpen && (
        <ReceiptImportSheet open onOpenChange={setIsReceiptImportOpen} />
      )}
    </>
  );
}
