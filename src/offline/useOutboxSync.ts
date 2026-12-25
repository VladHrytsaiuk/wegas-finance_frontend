import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";

import { plural } from "../mobile/plural";
import { flushOutbox, onSettled, pendingEntries, startOutbox } from "./outbox";

/** Усе, на що впливає нова операція чи чек. */
export const OPERATION_KEYS = [
  "transactions", "transactions-infinite", "accounts", "account", "stats", "goals", "goal", "counterparties",
  "counterparty", "assets", "asset", "templates", "reminders", "inbox",
];

const RETRY = 20_000;

/** Надсилає чергу, щойно є нагода: запуск, повернення в застосунок, поява мережі. */
export function useOutboxSync() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const flush = () => {
      if (document.visibilityState === "visible" && pendingEntries().some((e) => !e.error)) void flushOutbox();
    };
    void startOutbox().then(flush);
    const stop = onSettled(({ sent, rejected, lane }) => {
      const keys = lane === "shopping" ? ["shopping-lists"] : OPERATION_KEYS;
      for (const key of keys) void queryClient.invalidateQueries({ queryKey: [key] });
      if (lane === "shopping") return;
      if (sent) toast.success(sent === 1 ? "Операцію надіслано" : `Надіслано ${sent} ${plural(sent, "операцію", "операції", "операцій")}`);
      if (rejected) toast.error("Сервер не прийняв операцію. Вона чекає вгорі «Операцій».");
    });
    // Подія «online» приходить не завжди: у метро мережа зʼявляється без неї.
    const timer = window.setInterval(flush, RETRY);
    window.addEventListener("online", flush);
    document.addEventListener("visibilitychange", flush);
    return () => {
      stop();
      window.clearInterval(timer);
      window.removeEventListener("online", flush);
      document.removeEventListener("visibilitychange", flush);
    };
  }, [queryClient]);
}
