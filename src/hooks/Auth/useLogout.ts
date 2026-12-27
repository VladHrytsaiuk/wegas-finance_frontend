import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";

import { useAuth } from "../../context/AuthContext";
import { logoutApi } from "../../services/apiAuth";
import { unsubscribePush } from "../../utils/push";

/** Вихід з акаунта. Памʼятка про Face ID лишається: з нею зручно повернутись. */
export function useLogout() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { lock } = useAuth();

  return useCallback(() => {
    // Чужі сповіщення на цьому пристрої більше не потрібні.
    unsubscribePush(localStorage.getItem("token") ?? undefined).catch(() => {});

    // Без інтернету вихід усе одно відбувається: на пристрої не лишається нічого.
    logoutApi().catch(() => {});

    localStorage.removeItem("token");
    localStorage.removeItem("user_name");
    localStorage.removeItem("user_id");
    localStorage.removeItem("user_email"); // щоб наступного разу питало email і пароль
    lock();

    queryClient.removeQueries();
    queryClient.clear();

    navigate("/login");
  }, [navigate, queryClient, lock]);
}
