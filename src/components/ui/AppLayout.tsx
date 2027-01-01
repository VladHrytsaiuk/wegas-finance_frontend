import { useCallback, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";

import { useUserRole } from "../../hooks/useUserRole";
import { useWebSocketAuth } from "../../hooks/useWebSocketAuth";
import { useBudgetWarnings } from "../../hooks/Budgets/useBudgetWarnings";
import { useFamilyChanges } from "../../hooks/useFamilyChanges";
import { useIsMobile } from "../../hooks/useIsMobile";
import { usePushEvents } from "../../hooks/usePushEvents";
import { clearSavedQueries } from "../../offline/savedQueries";
import { useOutboxSync } from "../../offline/useOutboxSync";

import DesktopShell from "../../desktop/DesktopShell";
import MobileLayout from "../../layouts/MobileLayout";
import Onboarding from "../../views/mobile/Onboarding/Onboarding";

function AppLayout() {
  const { t } = useTranslation(["common", "accounts", "settings"]);
  const { user } = useUserRole();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  useBudgetWarnings();
  useOutboxSync();
  usePushEvents();
  useFamilyChanges();

  // Акаунт змінили в іншій вкладці: ця досі показувала б попередній, хоча
  // запити вже йдуть від нового. user_id пишеться лише під час входу й виходу.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === "user_id" && e.oldValue !== e.newValue) window.location.reload();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // 1. WebSocket logic for global events (like being removed from family)
  const onWebSocketMessage = useCallback(
    (data: { type: string; user_id?: unknown; left?: unknown }) => {
      // Сервер сам забрав нові операції з банку: оновлюємо все, де видно гроші.
      if (data.type === "transactions_imported") {
        for (const key of ["transactions", "transactions-infinite", "accounts", "account", "stats", "inbox", "counterparties", "templates", "reminders", "phone"]) {
          queryClient.invalidateQueries({ queryKey: [key] });
        }
        return;
      }
      if (data.type === "member_removed") {
        if (data.user_id === user?.id) {
          // This user was removed/kicked
          if (!data.left) toast.error(
            t("settings:usersPage.alert_kicked", "Вас було видалено з сім'ї"),
            {
              duration: 6000,
              id: "kicked-notice",
            },
          );

          // 1. Invalidate all cached data
          clearSavedQueries();
          queryClient.invalidateQueries();

          // 2. Clear specific finance data to prevent seeing old family data
          queryClient.removeQueries({ queryKey: ["accounts"] });
          queryClient.removeQueries({ queryKey: ["transactions"] });
          queryClient.removeQueries({ queryKey: ["dashboard"] });

          // 3. Force re-fetch of current user to get new FamilyID
          queryClient.refetchQueries({ queryKey: ["me"] });

          // 4. Redirect to dashboard and reload to ensure clean state
          navigate("/dashboard");
          setTimeout(() => window.location.reload(), 500);
        } else {
          // Someone else was removed, just refresh the family member list
          queryClient.invalidateQueries({ queryKey: ["users"] });
        }
      }
    },
    [user?.id, queryClient, navigate, t],
  );

  useWebSocketAuth(onWebSocketMessage);

  // 5. Switch Layouts
  return (
    <>
      {isMobile ? <MobileLayout /> : <DesktopShell />}
      <Onboarding />
    </>
  );
}

export default AppLayout;
