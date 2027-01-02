import { Suspense, useState, type ReactNode, useEffect } from "react";
import { ADD_EVENT } from "../views/mobile/Onboarding/state";
import { NavLink, useLocation } from "react-router-dom";
import styled from "styled-components";
import { useQuery } from "@tanstack/react-query";
import {
  HiOutlineBriefcase,
  HiOutlineHome,
  HiOutlineQueueList,
  HiOutlineCreditCard,
  HiOutlineEllipsisHorizontalCircle,
  HiPlus,
} from "react-icons/hi2";

import { useWorkspace } from "../context/WorkspaceContext";
import { openKeyboard } from "./openKeyboard";
import { AddSheet } from "../views/mobile/AddSheet/AddSheet";
import { UploadSheet } from "../views/mobile/Import/UploadSheet";
import { InvestAdd, InvestUpload } from "../views/mobile/Invest/lazySheets";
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
  "/loans",
  "/prices",
  "/advice",
  "/forecast",
  "/reminders",
  "/templates",
  "/payments",
  "/budgets",
  "/utility",
  "/settings",
  "/admin",
];
const INVEST_MORE = ["more", "payouts", "analytics", "plan", "advice", "goals", "taxes", "sources", "settings"].map((name) => `/investments/${name}`);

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

interface TabItem {
  to: string;
  label: string;
  icon: ReactNode;
  active?: boolean;
  badge?: ReactNode;
}

const TabLink = ({ to, label, icon, active, badge }: TabItem) => (
  <Tab to={to} $forceActive={active}>
    {icon}
    <TabLabel>{label}</TabLabel>
    {badge}
  </Tab>
);

export function TabBar() {
  const { pathname } = useLocation();
  const investing = useWorkspace().mode === "investments";
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [uploading, setUploading] = useState(false);

  const { data: pendingInboxCount = 0 } = useQuery({
    queryKey: ["inbox", "pending-count"],
    queryFn: getInboxPendingCountApi,
    staleTime: 30 * 1000,
    enabled: !investing,
  });

  const add = () => {
    // Витрату починають із суми: клавіатура відкривається разом із панеллю.
    if (!investing) openKeyboard();
    setIsMenuOpen(true);
  };
  // «Перші кроки» відкривають те саме, що й «+».
  useEffect(() => {
    window.addEventListener(ADD_EVENT, add);
    return () => window.removeEventListener(ADD_EVENT, add);
  });

  const starts = (path: string) => pathname.startsWith(path);
  const home = <HiOutlineHome aria-hidden="true" />;
  const queue = <HiOutlineQueueList aria-hidden="true" />;
  const more = <HiOutlineEllipsisHorizontalCircle aria-hidden="true" />;
  const [first, second, third, fourth]: TabItem[] = investing
    ? [
        { to: "/investments/dashboard", label: "Огляд", icon: home },
        { to: "/investments/portfolio", label: "Портфель", icon: <HiOutlineBriefcase aria-hidden="true" /> },
        { to: "/investments/operations", label: "Операції", icon: queue },
        { to: "/investments/more", label: "Ще", icon: more, active: starts("/settings") || INVEST_MORE.some(starts) },
      ]
    : [
        { to: "/dashboard", label: "Огляд", icon: home },
        {
          to: "/transactions",
          label: "Операції",
          icon: queue,
          active: starts("/inbox"),
          badge: pendingInboxCount > 0 && (
            <Badge aria-label={`Чеків до розбору: ${pendingInboxCount}`}>{pendingInboxCount > 99 ? "99+" : pendingInboxCount}</Badge>
          ),
        },
        { to: "/accounts", label: "Рахунки", icon: <HiOutlineCreditCard aria-hidden="true" /> },
        { to: "/more", label: "Ще", icon: more, active: MORE_SECTIONS.some(starts) },
      ];

  return (
    <>
      <Bar aria-label={investing ? "Меню інвестицій" : "Основне меню"} data-m-tabbar="">
        <TabLink {...first} />
        <TabLink {...second} />
        <PlusSlot>
          <PlusButton type="button" aria-label={investing ? "Нова операція" : "Додати"} onClick={add}>
            <HiPlus aria-hidden="true" />
          </PlusButton>
        </PlusSlot>
        <TabLink {...third} />
        <TabLink {...fourth} />
      </Bar>

      {investing ? (
        <Suspense fallback={null}>
          {isMenuOpen && <InvestAdd open onOpenChange={setIsMenuOpen} onUpload={() => setUploading(true)} />}
          {uploading && <InvestUpload open onOpenChange={setUploading} />}
        </Suspense>
      ) : (
        <>
          <AddSheet keepDraft open={isMenuOpen} onOpenChange={setIsMenuOpen} onUpload={() => setUploading(true)} />
          {uploading && <UploadSheet open onOpenChange={setUploading} />}
        </>
      )}
    </>
  );
}
