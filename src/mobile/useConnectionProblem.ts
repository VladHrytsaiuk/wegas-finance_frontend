import { useCallback, useSyncExternalStore } from "react";
import { useQueryClient, type Query } from "@tanstack/react-query";
import axios from "axios";

// Сервер недоступний: запит не дійшов або проксі відповів 502/503/504.
// Звичайні 4xx (немає налаштувань Monobank тощо) сюди не потрапляють.
const isConnectionError = (error: unknown) =>
  axios.isAxiosError(error) && (!error.response || [502, 503, 504].includes(error.response.status));

const isFailed = (query: Query) =>
  query.getObserversCount() > 0 && query.state.status === "error" && isConnectionError(query.state.error);

export function useConnectionProblem() {
  const client = useQueryClient();
  const cache = client.getQueryCache();
  const failed = useSyncExternalStore(
    useCallback((notify) => cache.subscribe(notify), [cache]),
    () => cache.getAll().some(isFailed),
  );
  const retry = useCallback(() => client.refetchQueries({ type: "active", predicate: isFailed }), [client]);
  return { failed, retry };
}
