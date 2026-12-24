import { createContext, useContext } from "react";
import type { Location, NavigateFunction } from "react-router-dom";

interface PanelState {
  background?: Location;
}

/**
 * Відкрити операцію панеллю поверх поточного екрана. Якщо панель уже відкрита,
 * лише міняємо її вміст: «Закрити» має повернути на екран, а не на попередню операцію.
 */
export function openTransaction(navigate: NavigateFunction, location: Location, to: string) {
  const open = !!(window.history.state as { usr?: PanelState } | null)?.usr?.background;
  const background = (location.state as PanelState | null)?.background ?? location;
  navigate(to, { state: { background }, replace: open });
}

/** Операція, відкрита панеллю: її рядок позначаємо в будь-якому списку. */
export const OpenTransactionContext = createContext<string | null>(null);
export const useOpenTransaction = () => useContext(OpenTransactionContext);

const DIRECT = "operations";

/** Стан для прямого посилання: під панеллю лежить стрічка операцій. */
export const directBackground = { pathname: "/transactions", search: "", hash: "", state: null, key: DIRECT };

/** Закрити операцію. Після прямого посилання «назад» вивело б із застосунку. */
export function closeTransaction(navigate: NavigateFunction, location: Location) {
  const background = (location.state as PanelState | null)?.background;
  if (background?.key === DIRECT || window.history.length <= 1) navigate("/transactions", { replace: true });
  else navigate(-1);
}
