import { useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  HiOutlineAdjustmentsHorizontal,
  HiOutlineArrowDownOnSquareStack,
  HiOutlineArrowLeft,
  HiOutlineBell,
  HiOutlineBolt,
  HiOutlineBriefcase,
  HiOutlineCalendarDays,
  HiOutlineChartBar,
  HiOutlineBookmark,
  HiOutlineChartPie,
  HiOutlineChatBubbleLeftRight,
  HiOutlineCheckCircle,
  HiOutlineChevronDoubleLeft,
  HiOutlineChevronDoubleRight,
  HiOutlineCreditCard,
  HiOutlineCog6Tooth,
  HiOutlineCube,
  HiOutlineDocumentCheck,
  HiOutlineFlag,
  HiOutlineGift,
  HiOutlineLightBulb,
  HiOutlineHome,
  HiOutlineQueueList,
  HiOutlineReceiptPercent,
  HiOutlineShieldCheck,
  HiOutlineBanknotes,
  HiOutlineUsers,
  HiPlus,
} from "react-icons/hi2";
import styled from "styled-components";

import { AdminNav } from "../components/AdminNav";
import { WorkspaceSwitch } from "../components/WorkspaceSwitch";
import { useWorkspace, WORKSPACE_HOME, type WorkspaceMode } from "../context/WorkspaceContext";
import { useExchangeRates } from "../hooks/useExchangeRates";
import { useUserRole } from "../hooks/useUserRole";
import { AvatarFace } from "../mobile/ui/Avatar";
import { useSettings } from "../context/SettingsContext";
import { arrangeMenu } from "../mobile/menuLayout";
import { FeedbackSheet } from "../mobile/FeedbackSheet";
import { Logo } from "../mobile/ui/Logo";
import { getInboxPendingCountApi } from "../services/apiInbox";
import { GroupTitle, Item } from "./menuItem";
import { MENU_NARROW, MENU_WIDE } from "./menuWidth";

// Меню ПК: усі розділи видно одразу, без згортання груп. Унизу — те, що треба
// рідко: курси, підтримка, профіль з налаштуваннями.

// Ширину знає й панель операції: вона стає в той самий правий край, що й вміст.
const Nav = styled.nav<{ $narrow: boolean }>`
  display: flex;
  flex-direction: column;
  width: ${(p) => (p.$narrow ? MENU_NARROW : MENU_WIDE)}px;
  /* Рівно вікно: на низькому екрані гортається список розділів, а профіль унизу лишається. */
  height: 100dvh;
  padding: 14px ${(p) => (p.$narrow ? 10 : 12)}px 12px;
  box-sizing: border-box;
  background: var(--m-canvas);
  color: var(--m-label);
  font-size: 14px;
`;

const Brand = styled(Link)`
  display: flex;
  align-items: center;
  height: 40px;
  padding: 0 8px;
  margin-bottom: 12px;
  border-radius: 10px;
`;

const AddButton = styled.button.attrs({ type: "button" })`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  flex-shrink: 0;
  height: 40px;
  margin-bottom: 14px;
  border: none;
  border-radius: 11px;
  background: var(--m-accent);
  color: var(--m-on-accent);
  font: inherit;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;

  &:hover {
    filter: brightness(1.08);
  }

  kbd {
    margin-left: 4px;
    font: inherit;
    font-size: 13px;
    font-weight: 500;
    opacity: 0.75;
  }
`;

const Scroll = styled.div`
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  margin: 0 -4px;
  padding: 2px 4px;
`;

const Count = styled.span<{ $narrow: boolean }>`
  margin-left: auto;
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  box-sizing: border-box;
  border-radius: 10px;
  background: var(--m-accent);
  color: var(--m-on-accent);
  font-size: 12px;
  font-weight: 600;
  line-height: 20px;
  text-align: center;

  ${(p) => p.$narrow && "position: absolute; top: 0; right: 0; min-width: 16px; height: 16px; padding: 0 4px; font-size: 11px; line-height: 16px;"}
`;

const Foot = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding-top: 10px;
`;

const Rates = styled.p`
  display: flex;
  gap: 14px;
  margin: 0;
  padding: 4px 10px 8px;
  font-size: 13px;
  color: var(--m-label-2);
`;

const FootButton = styled.button.attrs({ type: "button" })`
  display: flex;
  align-items: center;
  gap: 10px;
  height: 36px;
  padding: 0 10px;
  border: none;
  border-radius: 10px;
  background: none;
  font: inherit;
  color: var(--m-label-2);
  white-space: nowrap;
  cursor: pointer;

  svg {
    flex-shrink: 0;
    width: 19px;
    height: 19px;
  }

  &:hover {
    background: var(--m-surface-2);
    color: var(--m-label);
  }
`;

const Me = styled(Item)`
  height: 44px;
  gap: 8px;
  padding-left: 7px;
`;

const Initial = styled.span`
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: var(--m-accent);
  color: var(--m-on-accent);
  font-size: 13px;
  font-weight: 600;
`;

const MeText = styled.span`
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.25;

  span {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  small {
    font-size: 12px;
    font-weight: 400;
    color: var(--m-label-2);
  }
`;

interface Entry {
  to: string;
  label: string;
  icon: ReactNode;
}

const FINANCE: { title?: string; items: Entry[] }[] = [
  {
    items: [
      { to: "/dashboard", label: "Огляд", icon: <HiOutlineHome /> },
      { to: "/transactions", label: "Операції", icon: <HiOutlineQueueList /> },
      { to: "/inbox", label: "Чеки", icon: <HiOutlineReceiptPercent /> },
      { to: "/accounts", label: "Рахунки", icon: <HiOutlineCreditCard /> },
      { to: "/statistics", label: "Статистика", icon: <HiOutlineChartBar /> },
      { to: "/budgets", label: "Бюджети", icon: <HiOutlineChartPie /> },
      { to: "/payments", label: "Платежі", icon: <HiOutlineCalendarDays /> },
      { to: "/advice", label: "Поради", icon: <HiOutlineLightBulb /> },
      { to: "/templates", label: "Шаблони", icon: <HiOutlineBookmark /> },
    ],
  },
  {
    title: "Сімʼя",
    items: [
      { to: "/debts", label: "Борги", icon: <HiOutlineUsers /> },
      { to: "/loans", label: "Кредити", icon: <HiOutlineBanknotes /> },
      { to: "/goals", label: "Цілі", icon: <HiOutlineFlag /> },
      { to: "/shopping", label: "Покупки", icon: <HiOutlineCheckCircle /> },
      { to: "/wishlist", label: "Вішліст", icon: <HiOutlineGift /> },
    ],
  },
  {
    title: "Дім",
    items: [
      { to: "/utility", label: "Комуналка", icon: <HiOutlineBolt /> },
      { to: "/assets", label: "Активи", icon: <HiOutlineCube /> },
      { to: "/reminders", label: "Нагадування", icon: <HiOutlineBell /> },
    ],
  },
];

const INVESTMENTS: typeof FINANCE = [
  {
    items: [
      { to: "/investments/dashboard", label: "Огляд", icon: <HiOutlineHome /> },
      { to: "/investments/portfolio", label: "Портфель", icon: <HiOutlineBriefcase /> },
      { to: "/investments/operations", label: "Операції", icon: <HiOutlineQueueList /> },
      { to: "/investments/payouts", label: "Виплати", icon: <HiOutlineCalendarDays /> },
      { to: "/investments/analytics", label: "Аналітика", icon: <HiOutlineChartBar /> },
    ],
  },
  {
    title: "План",
    items: [
      { to: "/investments/goals", label: "Цілі", icon: <HiOutlineFlag /> },
      { to: "/investments/plan", label: "Що докупити", icon: <HiOutlineAdjustmentsHorizontal /> },
      { to: "/investments/advice", label: "Поради", icon: <HiOutlineLightBulb /> },
    ],
  },
  {
    title: "Облік",
    items: [
      { to: "/investments/taxes", label: "Податки", icon: <HiOutlineDocumentCheck /> },
      { to: "/investments/sources", label: "Імпорт", icon: <HiOutlineArrowDownOnSquareStack /> },
      { to: "/investments/settings", label: "Параметри", icon: <HiOutlineCog6Tooth /> },
    ],
  },
];

// Головне, завжди вгорі; решту людина закріплює чи прибирає сама.
const CORE = 4;

const GROUPS: Record<WorkspaceMode, typeof FINANCE> = { finance: FINANCE, investments: INVESTMENTS };

const Switch = styled.div`
  flex-shrink: 0;
  margin-bottom: 10px;

  & > div {
    grid-template-columns: 1fr 1fr;
  }
`;

interface SideMenuProps {
  narrow: boolean;
  onToggle: () => void;
  onAdd: () => void;
}

export function SideMenu({ narrow, onToggle, onAdd }: SideMenuProps) {
  const { pathname } = useLocation();
  const { user } = useUserRole();
  const { mode } = useWorkspace();
  const { usd, eur, isLoading } = useExchangeRates();
  const [feedback, setFeedback] = useState(false);
  const { menu } = useSettings();
  const { data: receipts = 0 } = useQuery({
    queryKey: ["inbox", "pending-count"],
    queryFn: getInboxPendingCountApi,
    staleTime: 30 * 1000,
  });

  const arranged = arrangeMenu(FINANCE, menu);
  const groups =
    mode === "finance"
      ? arranged.groups.map((group, i) =>
          i ? group : { ...group, items: [...group.items.slice(0, CORE), ...arranged.pinned, ...group.items.slice(CORE)] },
        )
      : GROUPS[mode];

  const name = user?.name || localStorage.getItem("user_name") || "Профіль";
  const isPlatformAdmin = (user as { is_platform_admin?: boolean } | undefined)?.is_platform_admin;
  const rate = (value: number) => value.toFixed(2).replace(".", ",");
  const tip = (label: string) => (narrow ? { title: label, "aria-label": label } : {});

  if (pathname.startsWith("/admin")) {
    return (
      <Nav $narrow={narrow} aria-label="Адмін-панель" data-m-tabbar="">
        <Item to="/dashboard" {...tip("До застосунку")} style={{ marginBottom: 16 }}>
          <HiOutlineArrowLeft aria-hidden="true" />
          {!narrow && "До застосунку"}
        </Item>
        <Scroll>
          <AdminNav isCollapsed={narrow} />
        </Scroll>
        <Toggle narrow={narrow} onToggle={onToggle} />
      </Nav>
    );
  }

  return (
    <Nav $narrow={narrow} aria-label="Основне меню" data-m-tabbar="">
      <Brand to={WORKSPACE_HOME[mode]} aria-label="WEGAS Finance, на головну">
        <Logo view={narrow ? "mark" : "row"} height={narrow ? 24 : 22} alt="" />
      </Brand>
      {narrow ? (
        <WorkspaceSwitch narrow />
      ) : (
        <Switch data-tour="space">
          <WorkspaceSwitch />
        </Switch>
      )}
      <AddButton onClick={onAdd} aria-label="Нова операція" aria-keyshortcuts="N" title="Нова операція, клавіша N">
        <HiPlus size={18} aria-hidden="true" />
        {!narrow && (
          <>
            Нова операція
            <kbd>N</kbd>
          </>
        )}
      </AddButton>

      <Scroll>
        {groups.map((group, i) => group.items.length > 0 && (
          <div key={i} data-tour={`menu-${mode}-${i}`}>
            {group.title && <GroupTitle $narrow={narrow}>{group.title}</GroupTitle>}
            {group.items.map((item) => (
              <Item
                key={item.to}
                to={item.to}
                {...tip(item.label)}
                {...(item.to === "/inbox" && receipts > 0 && { "aria-label": `${item.label}, до розбору: ${receipts}` })}
              >
                {item.icon}
                {!narrow && item.label}
                {item.to === "/inbox" && receipts > 0 && (
                  <Count $narrow={narrow} aria-hidden="true">
                    {receipts > 99 ? "99+" : receipts}
                  </Count>
                )}
              </Item>
            ))}
          </div>
        ))}
      </Scroll>

      <Foot>
        {!narrow && !isLoading && usd && eur && (
          <Rates title="Курс до гривні">
            <span>$ {rate(usd)}</span>
            <span>€ {rate(eur)}</span>
          </Rates>
        )}
        {isPlatformAdmin && (
          <Item to="/admin" {...tip("Адмін-панель")}>
            <HiOutlineShieldCheck />
            {!narrow && "Адмін-панель"}
          </Item>
        )}
        <FootButton onClick={() => setFeedback(true)} {...tip("Підтримка")}>
          <HiOutlineChatBubbleLeftRight aria-hidden="true" />
          {!narrow && "Підтримка"}
        </FootButton>
        <Toggle narrow={narrow} onToggle={onToggle} />
        <Me to="/settings" {...tip(`${name}, налаштування`)}>
          <Initial aria-hidden="true">
            <AvatarFace person={{ ...user, name }} />
          </Initial>
          {!narrow && (
            <MeText>
              <span>{name}</span>
              <small>Налаштування</small>
            </MeText>
          )}
        </Me>
      </Foot>
      <FeedbackSheet open={feedback} onOpenChange={setFeedback} />
    </Nav>
  );
}

function Toggle({ narrow, onToggle }: { narrow: boolean; onToggle: () => void }) {
  const label = narrow ? "Розгорнути меню" : "Згорнути меню";
  return (
    <FootButton onClick={onToggle} aria-expanded={!narrow} title={narrow ? label : undefined} aria-label={label}>
      {narrow ? <HiOutlineChevronDoubleRight aria-hidden="true" /> : <HiOutlineChevronDoubleLeft aria-hidden="true" />}
      {!narrow && "Згорнути меню"}
    </FootButton>
  );
}
