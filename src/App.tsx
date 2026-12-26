import { StatusScreen } from "./mobile/StatusScreen";
import { useIsMobile } from "./hooks/useIsMobile";
import { Suspense, useEffect, useState } from "react";
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import type { Location } from "react-router-dom";
import { isAxiosError } from "axios";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { Toaster } from "react-hot-toast";
import { SingleToast } from "./mobile/SingleToast";

import { GlobalStyle } from "./styles/GlobalStyle";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import { SettingsProvider } from "./context/SettingsContext";
import { HeaderProvider } from "./context/HeaderContext";
import { WorkspaceProvider } from "./context/WorkspaceContext";
import { SyncProvider } from "./context/SyncContext";
import { BootstrapProvider, useBootstrap } from "./context/BootstrapContext";

import { clearSavedQueries, keepQueries, restoreQueries } from "./offline/savedQueries";
import { AppLock } from "./components/AppLock";
import ProtectedRoute from "./components/ProtectedRoute";
import AppLayout from "./components/ui/AppLayout";
import { OpenTransactionContext } from "./desktop/openTransaction";
import { TransactionPanel } from "./desktop/TransactionPanel";
import {
  AccountsPage,
  AssetsPage,
  DebtsPage,
  GoalsPage,
  BudgetsPage,
  RemindersPage,
  TemplatesPage,
  PaymentsPage,
  MorePage,
  OperationsPage,
  OverviewPage,
  ReceiptsPage,
  SettingsPage,
  ShoppingPage,
  StatDetailPage,
  StatisticsPage,
  TransactionPage,
  UtilityPage,
  WishlistPage,
  preloadMainScreens,
  preloadScreen,
} from "./desktop/pages";
import {
  InvestAnalyticsPage,
  InvestGate,
  InvestGoalsPage,
  InvestHistoryPage,
  InvestMorePage,
  InvestOperationsPage,
  InvestOverviewPage,
  InvestPayoutsPage,
  InvestPlanPage,
  InvestPortfolioPage,
  InvestSettingsPage,
  InvestSourcesPage,
  InvestTaxesPage,
  InvestTaxRulesPage,
} from "./desktop/investPages";
import { lazyPage } from "./utils/lazyPage";
import { clearSnapshots, readSnapshot, writeSnapshot } from "./utils/snapshot";
import { getMeApi, type UserProfile } from "./services/apiUsers";
import { AppErrorBoundary } from "./components/ui/AppErrorBoundary";
import api from "./services/Axios";

// --- LAZY LOADED PAGES ---
const Login = lazyPage(() => import("./views/mobile/Auth/MobileLogin"));
const PinLogin = lazyPage(() => import("./views/mobile/Auth/MobilePinLogin"));
const Register = lazyPage(() => import("./views/mobile/Auth/MobileRegister"));
const General = lazyPage(() => import("./views/mobile/Settings/MobileGeneralSettings"));
const Profile = lazyPage(() => import("./views/mobile/Settings/MobileProfile"));
const Integrations = lazyPage(() => import("./views/mobile/Settings/MobileIntegrations"));
const Security = lazyPage(() => import("./views/mobile/Settings/MobileSecurity"));
const Categories = lazyPage(() => import("./views/mobile/Settings/MobileCategories"));
const Tags = lazyPage(() => import("./views/mobile/Settings/MobileTags"));
const Counterparties = lazyPage(() => import("./views/mobile/Settings/MobileCounterparties"));
const FamilySettings = lazyPage(() => import("./views/mobile/Settings/MobileFamily"));
const Export = lazyPage(() => import("./views/mobile/Settings/MobileExport"));
const PageNotFound = lazyPage(() => import("./pages/PageNotFound"));
const AdminCatalog = lazyPage(() => import("./pages/admin/AdminCatalog"));
const AdminUsers = lazyPage(() => import("./pages/admin/AdminUsers"));
const AdminBanks = lazyPage(() => import("./pages/admin/AdminBanks"));
const AdminPlaces = lazyPage(() => import("./pages/admin/AdminPlaces"));
const AdminAudit = lazyPage(() => import("./pages/admin/AdminAudit"));
const AdminOverview = lazyPage(() => import("./pages/admin/AdminOverview"));
const AdminGuard = lazyPage(() => import("./components/AdminGuard"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000,
      // Без мережі запит має одразу впасти, а не мовчки чекати: інакше порожній
      // екран казав би «тут нічого немає».
      networkMode: "always",
      refetchOnReconnect: true,
      // «Не знайдено» чи «немає доступу» повтор не виправить; збій мережі — так.
      retry: (failures, error) => {
        const status = isAxiosError(error) ? error.response?.status : undefined;
        return navigator.onLine && failures < 3 && !(status && status >= 400 && status < 500);
      },
    },
    mutations: { networkMode: "always" },
  },
});
keepQueries(queryClient);

// Профіль памʼятаємо між запусками: з ним екран зʼявляється одразу, а сервер тим
// часом підтверджує вхід. updatedAt: 0 — знімок завжди перепитуємо.
const PROFILE = "me";
const savedProfile = readSnapshot<UserProfile>(PROFILE);
if (savedProfile) queryClient.setQueryData(["me"], savedProfile, { updatedAt: 0 });
queryClient.getQueryCache().subscribe((event) => {
  if (event.query.queryKey[0] !== "me" || event.query.queryKey.length > 1) return;
  if (event.type === "removed") {
    clearSnapshots();
    clearSavedQueries();
  }
  else if (event.type === "updated" && event.action.type === "success") writeSnapshot(PROFILE, event.query.state.data);
});

/** До першого малювання: файл потрібного екрана й профіль вантажаться разом. */
// eslint-disable-next-line react-refresh/only-export-components
export async function prepareApp() {
  const isMobile = window.innerWidth < 768;
  const restored = restoreQueries(queryClient);
  if (!localStorage.getItem("token")) return restored;
  void queryClient.prefetchQuery({ queryKey: ["me"], queryFn: getMeApi, retry: 1 });
  await Promise.all([restored, preloadScreen(window.location.pathname, isMobile)]);
  window.setTimeout(() => void preloadMainScreens(isMobile), 2500);
}

// --- Memoized or Static Objects ---
const TOASTER_CONTAINER_STYLE = {
  top: "calc(env(safe-area-inset-top) + 12px)",
  zIndex: 999999,
};
const TOASTER_OPTIONS = {
  success: { duration: 3000 },
  error: { duration: 5000 },
  style: {
    fontSize: "15px",
    maxWidth: "500px",
    padding: "12px 16px",
    backgroundColor: "var(--color-bg-surface)",
    color: "var(--color-text-main)",
    border: "1px solid var(--color-border)",
    boxShadow: "var(--shadow-md)",
  },
};

const NOOP_SET_TOKEN = () => {};
type ModalLocationState = {
  background?: Location;
};

function RouteStageFallback({
  stage,
}: {
  stage: "bootstrap" | "resources";
}) {
  const { setStage } = useBootstrap();

  useEffect(() => {
    setStage(stage);
  }, [setStage, stage]);

  return null;
}

function RouteStageReady({ children }: { children: React.ReactNode }) {
  const { setStage } = useBootstrap();

  useEffect(() => {
    let cancelled = false;

    window.requestAnimationFrame(() => {
      if (!cancelled) {
        setStage("hidden");
        window.dispatchEvent(new Event("app:ready"));
      }
    });

    return () => {
      cancelled = true;
    };
  }, [setStage]);

  return <>{children}</>;
}

function withRouteSuspense(
  element: React.ReactNode,
  stage: "bootstrap" | "resources",
) {
  return (
    <Suspense fallback={<RouteStageFallback stage={stage} />}>
      <RouteStageReady>{element}</RouteStageReady>
    </Suspense>
  );
}

function AppRoutes() {
  const location = useLocation();
  const isMobile = useIsMobile();
  // На ПК операція відкривається панеллю поверх екрана, з якого її вибрали.
  const openId = location.pathname.match(/^\/transactions\/([^/]+)$/)?.[1] ?? null;
  const background = isMobile ? undefined : (location.state as ModalLocationState | null)?.background;
  const panelOpen = !!background && !!openId;
  const [isMaintenance, setIsMaintenance] = useState(false);

  useEffect(() => {
    // 1. Initial check for maintenance mode
    const checkMaintenance = async () => {
      try {
        const adminBypass = new URLSearchParams(window.location.search).get("admin") === "true";
        if (adminBypass) return; // Admins bypass the early check

        // If the user is already logged in (has a token), we let them proceed.
        // The backend will check if they are an admin. If they are not, it will 
        // return 503 for their API requests, which Axios will catch and trigger the maintenance screen.
        if (localStorage.getItem("token")) return;

        const { data } = await api.get("/system/info");
        if (data.maintenance_mode) {
          setIsMaintenance(true);
        }
      } catch {
        // Ignore errors, let normal app flow handle it
      }
    };
    checkMaintenance();

    // 2. Listen for 503 intercepts from any other request
    const handleMaintenance = () => setIsMaintenance(true);
    window.addEventListener("maintenanceMode", handleMaintenance);
    return () => window.removeEventListener("maintenanceMode", handleMaintenance);
  }, []);

  if (isMaintenance) {
    const bootstrapElement = document.getElementById("app-bootstrap");
    if (bootstrapElement) bootstrapElement.classList.add("is-hidden");
    window.dispatchEvent(new Event("app:ready"));

    return (
      <StatusScreen
        pose="kava"
        title="Система в режимі обслуговування"
        message="Зараз проводяться технічні роботи. Ми повернемось до роботи якнайшвидше! Спробуйте оновити сторінку пізніше."
        actionLabel="Оновити сторінку"
        onAction={() => window.location.reload()}
      />
    );
  }

  return (
    <AppErrorBoundary resetKey={(background || location).key || location.pathname}>
      <OpenTransactionContext.Provider value={panelOpen ? openId : null}>
        <Routes location={background || location}>
          <Route
            element={
              <AppLock>
                <ProtectedRoute>
                  {withRouteSuspense(<AppLayout />, "resources")}
                </ProtectedRoute>
              </AppLock>
            }
          >
            <Route
              index
              element={withRouteSuspense(
                <Navigate replace to="dashboard" />,
                "resources",
              )}
            />
            <Route
              path="dashboard"
              element={withRouteSuspense(<OverviewPage />, "resources")}
            />
            <Route
              path="inbox"
              element={withRouteSuspense(<ReceiptsPage />, "resources")}
            />
            <Route
              path="inbox/:inboxId"
              element={withRouteSuspense(<ReceiptsPage />, "resources")}
            />
            <Route path="admin" element={withRouteSuspense(<AdminGuard />, "resources")}>
              <Route index element={withRouteSuspense(<AdminOverview />, "resources")} />
              <Route path="categories" element={withRouteSuspense(<AdminCatalog />, "resources")} />
              <Route path="counterparties" element={withRouteSuspense(<AdminCatalog />, "resources")} />
              <Route path="banks" element={withRouteSuspense(<AdminBanks />, "resources")} />
              <Route path="places" element={withRouteSuspense(<AdminPlaces />, "resources")} />
              <Route path="users" element={withRouteSuspense(<AdminUsers />, "resources")} />
              <Route path="audit" element={withRouteSuspense(<AdminAudit />, "resources")} />
            </Route>
            <Route
              path="accounts"
              element={withRouteSuspense(<AccountsPage />, "resources")}
            />
            <Route
              path="accounts/:accountId"
              element={withRouteSuspense(<AccountsPage />, "resources")}
            />
            <Route
              path="transactions"
              element={withRouteSuspense(<OperationsPage />, "resources")}
            />
            <Route
              path="transactions/:transactionId"
              element={withRouteSuspense(<TransactionPage />, "resources")}
            />
            <Route
              path="statistics"
              element={withRouteSuspense(<StatisticsPage />, "resources")}
            />
            <Route
              path="statistics/:by/:id"
              element={withRouteSuspense(<StatDetailPage />, "resources")}
            />
            <Route
              path="debts"
              element={withRouteSuspense(<DebtsPage />, "resources")}
            />
            <Route
              path="debts/:id"
              element={withRouteSuspense(<DebtsPage />, "resources")}
            />
            <Route
              path="budgets"
              element={withRouteSuspense(<BudgetsPage />, "resources")}
            />
            <Route
              path="budgets/:id"
              element={withRouteSuspense(<BudgetsPage />, "resources")}
            />
            <Route
              path="goals"
              element={withRouteSuspense(<GoalsPage />, "resources")}
            />
            <Route
              path="goals/:id"
              element={withRouteSuspense(<GoalsPage />, "resources")}
            />
            <Route
              path="assets"
              element={withRouteSuspense(<AssetsPage />, "resources")}
            />
            <Route
              path="assets/:id"
              element={withRouteSuspense(<AssetsPage />, "resources")}
            />
            <Route
              path="templates"
              element={withRouteSuspense(<TemplatesPage />, "resources")}
            />
            <Route
              path="payments"
              element={withRouteSuspense(<PaymentsPage />, "resources")}
            />
            <Route
              path="reminders"
              element={withRouteSuspense(<RemindersPage />, "resources")}
            />
            <Route
              path="utility"
              element={withRouteSuspense(<UtilityPage />, "resources")}
            />
            <Route
              path="utility/analytics"
              element={withRouteSuspense(<UtilityPage />, "resources")}
            />
            <Route
              path="utility/:id"
              element={withRouteSuspense(<UtilityPage />, "resources")}
            />
            <Route
              path="utility/:id/analytics"
              element={withRouteSuspense(
                <UtilityPage />,
                "resources",
              )}
            />
            <Route
              path="shopping"
              element={withRouteSuspense(<ShoppingPage />, "resources")}
            />
            <Route
              path="shopping/:id"
              element={withRouteSuspense(<ShoppingPage />, "resources")}
            />
            <Route
              path="wishlist"
              element={withRouteSuspense(<WishlistPage />, "resources")}
            />
            <Route
              path="wishlist/:groupId"
              element={withRouteSuspense(<WishlistPage />, "resources")}
            />
            <Route
              path="more"
              element={withRouteSuspense(<MorePage />, "resources")}
            />
            <Route path="investments" element={withRouteSuspense(<InvestGate />, "resources")}>
              <Route index element={<Navigate replace to="/investments/dashboard" />} />
              <Route path="dashboard" element={withRouteSuspense(<InvestOverviewPage />, "resources")} />
              <Route path="portfolio" element={withRouteSuspense(<InvestPortfolioPage />, "resources")} />
              <Route path="portfolio/account/:accountId" element={withRouteSuspense(<InvestPortfolioPage />, "resources")} />
              <Route path="portfolio/:id" element={withRouteSuspense(<InvestPortfolioPage />, "resources")} />
              <Route path="operations" element={withRouteSuspense(<InvestOperationsPage />, "resources")} />
              <Route path="operations/:id" element={withRouteSuspense(<InvestOperationsPage />, "resources")} />
              <Route path="payouts" element={withRouteSuspense(<InvestPayoutsPage />, "resources")} />
              <Route path="analytics" element={withRouteSuspense(<InvestAnalyticsPage />, "resources")} />
              <Route path="plan" element={withRouteSuspense(<InvestPlanPage />, "resources")} />
              <Route path="goals" element={withRouteSuspense(<InvestGoalsPage />, "resources")} />
              <Route path="goals/:id" element={withRouteSuspense(<InvestGoalsPage />, "resources")} />
              <Route path="taxes" element={withRouteSuspense(<InvestTaxesPage />, "resources")} />
              <Route path="taxes/rules" element={withRouteSuspense(<InvestTaxRulesPage />, "resources")} />
              <Route path="sources" element={withRouteSuspense(<InvestSourcesPage />, "resources")} />
              <Route path="sources/:id" element={withRouteSuspense(<InvestSourcesPage />, "resources")} />
              <Route path="settings" element={withRouteSuspense(<InvestSettingsPage />, "resources")} />
              <Route path="settings/history" element={withRouteSuspense(<InvestHistoryPage />, "resources")} />
              <Route path="more" element={withRouteSuspense(<InvestMorePage />, "resources")} />
            </Route>
            <Route
              path="settings"
              element={withRouteSuspense(<SettingsPage />, "resources")}
            >
              <Route
                path="general"
                element={withRouteSuspense(<General />, "resources")}
              />
              <Route path="finance" element={<Navigate replace to="/settings/general" />} />
              <Route
                path="profile"
                element={withRouteSuspense(<Profile />, "resources")}
              />
              <Route
                path="integrations"
                element={withRouteSuspense(<Integrations />, "resources")}
              />
              <Route
                path="security"
                element={withRouteSuspense(<Security />, "resources")}
              />
              <Route
                path="users"
                element={withRouteSuspense(<FamilySettings />, "resources")}
              />
              <Route
                path="categories"
                element={withRouteSuspense(<Categories />, "resources")}
              />
              <Route
                path="tags"
                element={withRouteSuspense(<Tags />, "resources")}
              />
              <Route
                path="counterparties"
                element={withRouteSuspense(<Counterparties />, "resources")}
              />
              <Route
                path="export"
                element={withRouteSuspense(<Export />, "resources")}
              />
            </Route>
          </Route>

          <Route
            path="login"
            element={withRouteSuspense(
              <Login setToken={NOOP_SET_TOKEN} />,
              "bootstrap",
            )}
          />
          <Route
            path="pin-login"
            element={withRouteSuspense(<PinLogin />, "bootstrap")}
          />
          <Route
            path="register"
            element={withRouteSuspense(<Register />, "bootstrap")}
          />
          <Route
            path="*"
            element={withRouteSuspense(<PageNotFound />, "bootstrap")}
          />
        </Routes>

        {panelOpen && (
          <Routes>
            <Route path="transactions/:transactionId" element={<TransactionPanel />} />
          </Routes>
        )}
      </OpenTransactionContext.Provider>
    </AppErrorBoundary>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ReactQueryDevtools initialIsOpen={false} />
      <BootstrapProvider>
        <AuthProvider>
          <SyncProvider>
            <ThemeProvider>
              <SettingsProvider>
                <HeaderProvider>
                  <GlobalStyle />
                  <BrowserRouter>
                    <WorkspaceProvider>
                      <AppRoutes />
                    </WorkspaceProvider>
                  </BrowserRouter>
                  <SingleToast />
                  <Toaster
                    position="top-center"
                    gutter={12}
                    containerStyle={TOASTER_CONTAINER_STYLE}
                    toastOptions={TOASTER_OPTIONS}
                  />
                </HeaderProvider>
              </SettingsProvider>
            </ThemeProvider>
          </SyncProvider>
        </AuthProvider>
      </BootstrapProvider>
    </QueryClientProvider>
  );
}

export default App;
