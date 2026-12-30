import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { getChangesApi } from "../services/apiChanges";

const EVERY = 60_000;
/** Повернулись у застосунок: питаємо одразу, але не на кожне перемикання вікон. */
const PAUSE = 5_000;

/**
 * Зміни з інших пристроїв родини. Живе зʼєднання повідомляє лише про нові операції з
 * банку, і проксі може його не пропускати, тож раз на хвилину питаємо сервер, чи щось
 * змінилось. Дані перечитуємо, лише коли так, і тільки ті, що зараз на екрані.
 */
export function useFamilyChanges() {
  const queryClient = useQueryClient();

  useEffect(() => {
    let known: string | undefined;
    let askedAt = 0;
    let stopped = false;

    const ask = async () => {
      if (stopped || document.visibilityState !== "visible" || Date.now() - askedAt < PAUSE) return;
      askedAt = Date.now();
      try {
        const version = await getChangesApi();
        if (stopped) return;
        if (version === null) return stop();
        const changed = known !== undefined && known !== version;
        known = version;
        if (changed) void queryClient.invalidateQueries();
      } catch {
        // Немає звʼязку: спитаємо наступного разу.
      }
    };
    const timer = window.setInterval(ask, EVERY);
    const stop = () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", ask);
    };
    document.addEventListener("visibilitychange", ask);
    void ask();
    return stop;
  }, [queryClient]);
}
