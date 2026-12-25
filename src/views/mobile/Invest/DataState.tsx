import { useState } from "react";
import { useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { isAxiosError } from "axios";

import { Empty } from "../../../mobile/ui/Empty";
import { ScreenMessage, ScreenState } from "../../../mobile/ui/Loader";

type State = Pick<UseQueryResult, "isPending" | "isError" | "error">;

/** Наш сервер пояснює 404 у полі error. Без нього такої адреси він узагалі не знає: стара версія. */
const missingKind = (error: unknown) => {
  if (!isAxiosError<{ error?: string }>(error) || error.response?.status !== 404) return null;
  return error.response.data?.error ? "record" : "server";
};

/**
 * Екран, поки даних немає: вантажиться, не вдалося або такого запису не існує.
 * missing — що сказати, коли сервер відповів, а запису немає.
 */
export function DataState({ query, missing }: { query: State; missing?: string }) {
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  if (query.isPending) return <ScreenState loading>Завантаження…</ScreenState>;

  const kind = missingKind(query.error);
  if (missing && (!query.isError || kind === "record")) return <ScreenState>{missing}</ScreenState>;

  const retry = async () => {
    setBusy(true);
    await client.refetchQueries({ queryKey: ["invest"], type: "active", predicate: (q) => q.state.status === "error" });
    setBusy(false);
  };
  return (
    <ScreenMessage>
      <Empty pose="pomylka" title="Не вдалося завантажити дані" action={{ label: busy ? "Пробуємо…" : "Повторити", onClick: () => void (busy || retry()) }}>
        {kind === "server" && "Цей сервер ще не вміє рахувати інвестиції: на ньому стара версія програми."}
      </Empty>
    </ScreenMessage>
  );
}
