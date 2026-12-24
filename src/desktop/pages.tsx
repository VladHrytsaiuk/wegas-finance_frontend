import { lazy, type ComponentType, type LazyExoticComponent } from "react";
import { Navigate, Outlet, useLocation, useParams } from "react-router-dom";

import { useIsMobile } from "../hooks/useIsMobile";
import { BoardPage, ListDetail } from "./ListDetail";
import { directBackground } from "./openTransaction";

// Розділи застосунку. Екрани спільні для телефону й ПК; тут вирішується лише
// розкладка: на ПК список і деталі поруч, на телефоні по одному.
//
// Список і деталі одного розділу малює той самий компонент (обидва маршрути
// ведуть на нього), тому список не перемонтовується при виборі запису.

type Screen = LazyExoticComponent<ComponentType>;

const Overview = lazy(() => import("../views/mobile/Overview/MobileOverview"));
const Operations = lazy(() => import("../views/mobile/Operations/MobileOperations"));
const DesktopOperations = lazy(() => import("./DesktopOperations"));
const Transaction = lazy(() => import("../views/mobile/Transaction/MobileTransaction"));
const Statistics = lazy(() => import("../views/mobile/Statistics/MobileStatistics"));
const Receipts = lazy(() => import("./ReceiptsPane"));
const Receipt = lazy(() => import("../views/mobile/Inbox/MobileInboxEntry"));
const Accounts = lazy(() => import("../views/mobile/AccountsList/MobileAccountsList"));
const Account = lazy(() => import("../views/mobile/Accounts/MobileAccount"));
const Debts = lazy(() => import("../views/mobile/Debts/MobileDebts"));
const Debtor = lazy(() => import("../views/mobile/Debts/MobileDebtor"));
const Goals = lazy(() => import("../views/mobile/Goals/MobileGoals"));
const Goal = lazy(() => import("../views/mobile/Goals/MobileGoal"));
const Budgets = lazy(() => import("../views/mobile/Budgets/MobileBudgets"));
const Budget = lazy(() => import("../views/mobile/Budgets/MobileBudget"));
const Assets = lazy(() => import("../views/mobile/Assets/MobileAssets"));
const Asset = lazy(() => import("../views/mobile/Assets/MobileAsset"));
const Shopping = lazy(() => import("../views/mobile/Shopping/MobileShopping"));
const ShoppingList = lazy(() => import("../views/mobile/Shopping/MobileShoppingList"));
const Wishlist = lazy(() => import("../views/mobile/Wishlist/MobileWishlist"));
const WishlistItems = lazy(() => import("../views/mobile/Wishlist/MobileWishlistItems"));
const Utility = lazy(() => import("../views/mobile/Utility/MobileUtility"));
const Meter = lazy(() => import("../views/mobile/Utility/MobileMeter"));
const MeterAnalytics = lazy(() => import("../views/mobile/Utility/MobileMeterAnalytics"));
const UtilityAnalytics = lazy(() => import("../views/mobile/Utility/MobileUtilityAnalytics"));
const Settings = lazy(() => import("../views/mobile/Settings/MobileSettings"));
const More = lazy(() => import("../views/mobile/More/MobileMore"));

/** Розділ «список + запис». Інший запис — новий екран, а не старий зі старим станом. */
function section(base: string, List: Screen, Detail: Screen) {
  return function SectionPage() {
    const params = useParams();
    const id = Object.values(params).find(Boolean);
    return <ListDetail base={base} list={<List />} detail={id ? <Detail key={id} /> : null} />;
  };
}

export const AccountsPage = section("/accounts", Accounts, Account);
export const DebtsPage = section("/debts", Debts, Debtor);
export const GoalsPage = section("/goals", Goals, Goal);
export const BudgetsPage = section("/budgets", Budgets, Budget);
export const AssetsPage = section("/assets", Assets, Asset);
export const ShoppingPage = section("/shopping", Shopping, ShoppingList);
export const WishlistPage = section("/wishlist", Wishlist, WishlistItems);

const ReceiptsSection = section("/inbox", Receipts, Receipt);
export function ReceiptsPage() {
  const isMobile = useIsMobile();
  const { inboxId } = useParams();
  if (isMobile && !inboxId) return <Navigate replace to="/transactions?filter=inbox" />;
  return <ReceiptsSection />;
}

export function UtilityPage() {
  const { id } = useParams();
  const isAnalytics = useLocation().pathname.endsWith("/analytics");
  const detail = isAnalytics ? id ? <MeterAnalytics key={id} /> : <UtilityAnalytics /> : id ? <Meter key={id} /> : null;
  return <ListDetail base="/utility" list={<Utility />} detail={detail} deep={isAnalytics && !!id} />;
}

export function SettingsPage() {
  const isRoot = /^\/settings\/?$/.test(useLocation().pathname);
  return <ListDetail base="/settings" list={<Settings />} detail={isRoot ? null : <Outlet />} />;
}

export function OverviewPage() {
  return (
    <BoardPage>
      <Overview />
    </BoardPage>
  );
}

export function StatisticsPage() {
  return (
    <BoardPage>
      <Statistics />
    </BoardPage>
  );
}

export function OperationsPage() {
  const isMobile = useIsMobile();
  const { search } = useLocation();
  if (isMobile) return <Operations />;
  // Посилання «Чеки» з телефона.
  if (new URLSearchParams(search).get("filter") === "inbox") return <Navigate replace to="/inbox" />;
  return <DesktopOperations />;
}

/** Пряме посилання на операцію: на ПК — стрічка з відкритою панеллю. */
export function TransactionPage() {
  const isMobile = useIsMobile();
  const location = useLocation();
  if (isMobile) return <Transaction />;
  return (
    <Navigate
      replace
      to={location.pathname}
      state={{ background: directBackground }}
    />
  );
}

/** «Ще» є лише на телефоні: на ПК усе це в меню. */
export function MorePage() {
  return useIsMobile() ? <More /> : <Navigate replace to="/dashboard" />;
}
