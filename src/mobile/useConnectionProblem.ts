import { useCallback, useSyncExternalStore } from "react";
import { useQueryClient, type Query } from "@tanstack/react-query";

import { isConnectionError } from "../services/connection";

// Звичайні 4xx (немає налаштувань Monobank тощо) збоєм звʼязку не вважаємо.
const isFailed = (query: Query) =>
  query.getObserversCount() > 0 && query.state.status === "error" && isConnectionError(query.state.error);

/** За коли дані на екрані. Щойно збережені могли ще й не перепитуватись, тож без мережі зважаємо й на них. */
function shownSince(queries: Query[]) {
  const latest = (list: Query[]) => Math.max(0, ...list.map((query) => query.state.dataUpdatedAt));
  return latest(queries.filter(isFailed)) || (navigator.onLine ? 0 : latest(queries.filter((q) => q.getObserversCount() > 0)));
}

export function useConnectionProblem() {
  const client = useQueryClient();
  const cache = client.getQueryCache();
  const failed = useSyncExternalStore(
    useCallback((notify) => cache.subscribe(notify), [cache]),
    () => cache.getAll().some(isFailed),
  );
  // Екран показує збережене: кажемо, за коли це.
  const savedAt = useSyncExternalStore(
    useCallback((notify) => cache.subscribe(notify), [cache]),
    () => shownSince(cache.getAll()),
  );
  const retry = useCallback(() => client.refetchQueries({ type: "active", predicate: isFailed }), [client]);
  return { failed, savedAt, retry };
}
