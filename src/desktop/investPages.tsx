import type { ComponentType } from "react";
import { Navigate, Outlet, useLocation, useParams } from "react-router-dom";

import { useIsMobile } from "../hooks/useIsMobile";
import { useUserRole } from "../hooks/useUserRole";
import { lazyPage } from "../utils/lazyPage";
import { BoardPage, ListDetail } from "./ListDetail";

// Розділи простору «Інвестиції». Як і в бюджеті, екрани спільні для телефону й
// ПК, а тут вирішується лише розкладка.

const Overview = lazyPage(() => import("../views/mobile/Invest/InvestOverview"));
const Portfolio = lazyPage(() => import("../views/mobile/Invest/InvestPortfolio"));
const Asset = lazyPage(() => import("../views/mobile/Invest/InvestAsset"));
const Account = lazyPage(() => import("../views/mobile/Invest/InvestAccount"));
const Operations = lazyPage(() => import("../views/mobile/Invest/InvestOperations"));
const Operation = lazyPage(() => import("../views/mobile/Invest/InvestOperation"));
const Payouts = lazyPage(() => import("../views/mobile/Invest/InvestPayouts"));
const Analytics = lazyPage(() => import("../views/mobile/Invest/InvestAnalytics"));
const Plan = lazyPage(() => import("../views/mobile/Invest/InvestPlan"));
const Advice = lazyPage(() => import("../views/mobile/Invest/InvestAdvice"));
const Goals = lazyPage(() => import("../views/mobile/Invest/InvestGoals"));
const Goal = lazyPage(() => import("../views/mobile/Invest/InvestGoal"));
const Taxes = lazyPage(() => import("../views/mobile/Invest/InvestTaxes"));
const TaxRules = lazyPage(() => import("../views/mobile/Invest/InvestTaxRules"));
const Sources = lazyPage(() => import("../views/mobile/Invest/InvestSources"));
const Import = lazyPage(() => import("../views/mobile/Invest/InvestImport"));
const Settings = lazyPage(() => import("../views/mobile/Invest/InvestSettings"));
const History = lazyPage(() => import("../views/mobile/Invest/InvestHistory"));
const More = lazyPage(() => import("../views/mobile/Invest/InvestMore"));

type Preloadable = { preload: () => Promise<unknown> };

const SCREENS: Record<string, Preloadable[]> = {
  dashboard: [Overview],
  portfolio: [Portfolio, Asset],
  operations: [Operations, Operation],
  payouts: [Payouts],
  analytics: [Analytics],
  plan: [Plan],
  advice: [Advice],
  goals: [Goals, Goal],
  taxes: [Taxes],
  sources: [Sources, Import],
  settings: [Settings],
  more: [More],
};

// eslint-disable-next-line react-refresh/only-export-components
export async function preloadInvest(name = "dashboard") {
  await Promise.allSettled((SCREENS[name] ?? []).map((screen) => screen.preload()));
}

/** Дитячому профілю інвестиції не показуємо: сервер їх йому теж не віддає. */
export function InvestGate() {
  const { isStartupper, isLoading } = useUserRole();
  if (isLoading) return null;
  return isStartupper ? <Navigate replace to="/dashboard" /> : <Outlet />;
}

const board = (Screen: ComponentType) =>
  function InvestBoard() {
    return (
      <BoardPage>
        <Screen />
      </BoardPage>
    );
  };

export const InvestOverviewPage = board(Overview);
export const InvestPayoutsPage = board(Payouts);
export const InvestAnalyticsPage = board(Analytics);
export const InvestPlanPage = board(Plan);
export const InvestAdvicePage = board(Advice);
export const InvestTaxesPage = board(Taxes);
export const InvestTaxRulesPage = board(TaxRules);
export const InvestSettingsPage = board(Settings);
export const InvestHistoryPage = board(History);

export function InvestPortfolioPage() {
  const { id, accountId } = useParams();
  const detail = accountId ? <Account key={accountId} /> : id ? <Asset key={id} /> : null;
  return <ListDetail base="/investments/portfolio" list={<Portfolio />} detail={detail} />;
}

export function InvestOperationsPage() {
  const { id } = useParams();
  return <ListDetail base="/investments/operations" list={<Operations />} detail={id ? <Operation key={id} /> : null} />;
}

export function InvestGoalsPage() {
  const { id } = useParams();
  return <ListDetail base="/investments/goals" list={<Goals />} detail={id ? <Goal key={id} /> : null} />;
}

export function InvestSourcesPage() {
  const { id } = useParams();
  const isMobile = useIsMobile();
  // Імпорт — таблиця з рішеннями: на ПК їй потрібна вся ширина, а не колонка збоку.
  if (id) return isMobile ? <Import key={id} /> : <BoardPage><Import key={id} /></BoardPage>;
  return (
    <BoardPage>
      <Sources />
    </BoardPage>
  );
}

/** «Ще» є лише на телефоні: на ПК усе це в меню. */
export function InvestMorePage() {
  const { search } = useLocation();
  return useIsMobile() ? <More /> : <Navigate replace to={{ pathname: "/investments/dashboard", search }} />;
}
