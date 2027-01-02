import type { ComponentType } from "react";
import { Navigate, Outlet, useLocation, useParams } from "react-router-dom";

import { useIsMobile } from "../hooks/useIsMobile";
import { lazyPage } from "../utils/lazyPage";
import { DesktopOverview, Transaction } from "./lazyScreens";
import { preloadInvest } from "./investPages";
import { BoardPage, ListDetail } from "./ListDetail";
import { directBackground } from "./openTransaction";

// Розділи застосунку. Екрани спільні для телефону й ПК; тут вирішується лише
// розкладка: на ПК список і деталі поруч, на телефоні по одному.
//
// Список і деталі одного розділу малює той самий компонент (обидва маршрути
// ведуть на нього), тому список не перемонтовується при виборі запису.

type Screen = ComponentType;

const Overview = lazyPage(() => import("../views/mobile/Overview/MobileOverview"));
const Operations = lazyPage(() => import("../views/mobile/Operations/MobileOperations"));
const DesktopOperations = lazyPage(() => import("./DesktopOperations"));
const Statistics = lazyPage(() => import("../views/mobile/Statistics/MobileStatistics"));
const StatDetail = lazyPage(() => import("../views/mobile/Statistics/MobileStatDetail"));
const Receipts = lazyPage(() => import("./ReceiptsPane"));
const Receipt = lazyPage(() => import("../views/mobile/Inbox/MobileInboxEntry"));
const Accounts = lazyPage(() => import("../views/mobile/AccountsList/MobileAccountsList"));
const Account = lazyPage(() => import("../views/mobile/Accounts/MobileAccount"));
const Debts = lazyPage(() => import("../views/mobile/Debts/MobileDebts"));
const Debtor = lazyPage(() => import("../views/mobile/Debts/MobileDebtor"));
const Loans = lazyPage(() => import("../views/mobile/Loans/MobileLoans"));
const Loan = lazyPage(() => import("../views/mobile/Loans/MobileLoan"));
const Goals = lazyPage(() => import("../views/mobile/Goals/MobileGoals"));
const Goal = lazyPage(() => import("../views/mobile/Goals/MobileGoal"));
const Budgets = lazyPage(() => import("../views/mobile/Budgets/MobileBudgets"));
const Budget = lazyPage(() => import("../views/mobile/Budgets/MobileBudget"));
const Assets = lazyPage(() => import("../views/mobile/Assets/MobileAssets"));
const Asset = lazyPage(() => import("../views/mobile/Assets/MobileAsset"));
const Books = lazyPage(() => import("../views/mobile/Books/MobileBooks"));
const Book = lazyPage(() => import("../views/mobile/Books/MobileBook"));
const Templates = lazyPage(() => import("../views/mobile/Templates/MobileTemplates"));
const Payments = lazyPage(() => import("../views/mobile/Payments/MobilePayments"));
const Week = lazyPage(() => import("../views/mobile/Week/MobileWeek"));
const Month = lazyPage(() => import("../views/mobile/Recap/MobileMonth"));
const Year = lazyPage(() => import("../views/mobile/Recap/MobileYear"));
const Forecast = lazyPage(() => import("../views/mobile/Forecast/MobileForecast"));
const Prices = lazyPage(() => import("../views/mobile/Prices/MobilePrices"));
const Advice = lazyPage(() => import("../views/mobile/Advice/MobileAdvice"));
const Reminders = lazyPage(() => import("../views/mobile/Reminders/MobileReminders"));
const Shopping = lazyPage(() => import("../views/mobile/Shopping/MobileShopping"));
const ShoppingList = lazyPage(() => import("../views/mobile/Shopping/MobileShoppingList"));
const Wishlist = lazyPage(() => import("../views/mobile/Wishlist/MobileWishlist"));
const WishlistItems = lazyPage(() => import("../views/mobile/Wishlist/MobileWishlistItems"));
const Utility = lazyPage(() => import("../views/mobile/Utility/MobileUtility"));
const Meter = lazyPage(() => import("../views/mobile/Utility/MobileMeter"));
const MeterAnalytics = lazyPage(() => import("../views/mobile/Utility/MobileMeterAnalytics"));
const UtilityAnalytics = lazyPage(() => import("../views/mobile/Utility/MobileUtilityAnalytics"));
const Settings = lazyPage(() => import("../views/mobile/Settings/MobileSettings"));
const More = lazyPage(() => import("../views/mobile/More/MobileMore"));

type Preloadable = { preload: () => Promise<unknown> };

/** Файли екранів розділу: [список, запис]. */
const SCREENS: Record<string, (isMobile: boolean) => Preloadable[]> = {
  dashboard: (isMobile) =>
    isMobile ? [Overview] : [{ preload: () => Promise.all([Overview.preload(), DesktopOverview.preload()]) }],
  transactions: (isMobile) => [isMobile ? Operations : DesktopOperations, Transaction],
  inbox: () => [Receipts, Receipt],
  statistics: () => [Statistics, StatDetail],
  accounts: () => [Accounts, Account],
  debts: () => [Debts, Debtor],
  loans: () => [Loans, Loan],
  goals: () => [Goals, Goal],
  budgets: () => [Budgets, Budget],
  assets: () => [Assets, Asset],
  reminders: () => [Reminders],
  templates: () => [Templates],
  payments: () => [Payments],
  week: () => [Week],
  month: () => [Month],
  year: () => [Year],
  forecast: () => [Forecast],
  prices: () => [Prices],
  advice: () => [Advice],
  shopping: () => [Shopping, ShoppingList],
  wishlist: () => [Wishlist, WishlistItems],
  utility: () => [Utility, Meter],
  settings: () => [Settings],
  more: (isMobile) => (isMobile ? [More] : []),
};

/** Завантажує файли екрана за адресою. Невдача не страшна: екран попросить їх сам. */
// eslint-disable-next-line react-refresh/only-export-components
export async function preloadScreen(pathname: string, isMobile: boolean) {
  const [name = "", id] = pathname.split("/").filter(Boolean);
  if (name === "investments") return preloadInvest(id);
  if (name === "assets" && id === "books") return void (await Promise.allSettled([Books.preload(), Book.preload()]));
  const screens = SCREENS[name || "dashboard"]?.(isMobile) ?? [];
  await Promise.allSettled((id ? screens : screens.slice(0, 1)).map((screen) => screen.preload()));
}

/** Коли перший екран уже готовий, тихо дозавантажує ті, куди йдуть найчастіше. */
// eslint-disable-next-line react-refresh/only-export-components
export async function preloadMainScreens(isMobile: boolean) {
  for (const path of ["/dashboard", "/transactions/1", "/accounts/1", "/statistics", "/more", "/budgets", "/settings"]) {
    await preloadScreen(path, isMobile);
  }
}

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
export const LoansPage = section("/loans", Loans, Loan);
export const GoalsPage = section("/goals", Goals, Goal);
export const BudgetsPage = section("/budgets", Budgets, Budget);
export const AssetsPage = section("/assets", Assets, Asset);
export const BooksPage = section("/assets/books", Books, Book);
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

export function TemplatesPage() {
  return (
    <BoardPage>
      <Templates />
    </BoardPage>
  );
}

export function PaymentsPage() {
  return (
    <BoardPage>
      <Payments />
    </BoardPage>
  );
}

export function WeekPage() {
  return (
    <BoardPage>
      <Week />
    </BoardPage>
  );
}

export function MonthPage() {
  return (
    <BoardPage>
      <Month />
    </BoardPage>
  );
}

export function YearPage() {
  return (
    <BoardPage>
      <Year />
    </BoardPage>
  );
}

export function ForecastPage() {
  return (
    <BoardPage>
      <Forecast />
    </BoardPage>
  );
}

export function PricesPage() {
  return (
    <BoardPage>
      <Prices />
    </BoardPage>
  );
}

export function AdvicePage() {
  return (
    <BoardPage>
      <Advice />
    </BoardPage>
  );
}

export function RemindersPage() {
  return (
    <BoardPage>
      <Reminders />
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

export function StatDetailPage() {
  const { by, id } = useParams();
  if (!by || !["category", "counterparty", "tag"].includes(by)) return <Navigate replace to="/statistics" />;
  return (
    <BoardPage>
      <StatDetail key={`${by}/${id}`} />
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
