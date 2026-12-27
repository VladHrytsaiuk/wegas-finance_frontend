import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";

/** Дотик до сповіщення відкриває потрібний екран; цифра на іконці зникає, коли застосунок відкрили. */
export function usePushEvents() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const { type, url } = (event.data ?? {}) as { type?: string; url?: string };
      if (type !== "open" || !url?.startsWith("/") || url.startsWith("//")) return;
      void queryClient.invalidateQueries();
      navigate(url);
    };
    navigator.serviceWorker?.addEventListener("message", onMessage);
    return () => navigator.serviceWorker?.removeEventListener("message", onMessage);
  }, [navigate, queryClient]);

  useEffect(() => {
    const clear = () => {
      if (document.visibilityState === "visible") void navigator.clearAppBadge?.().catch(() => {});
    };
    clear();
    document.addEventListener("visibilitychange", clear);
    return () => document.removeEventListener("visibilitychange", clear);
  }, []);
}
