import type { Account } from "../../../types";

/** З яких рахунків дорослий може дати гроші: спершу свої, які ведуть вручну, і ті, якими користувались останніми. */
export const payerAccounts = (accounts: Account[], me: string | undefined, childId: string, currency?: string) =>
  accounts
    .filter((a) => !a.is_group && !a.is_archived && !a.closed && a.user_id !== childId && (!currency || a.currency === currency))
    .sort(
      (a, b) =>
        Number(b.user_id === me) - Number(a.user_id === me) || Number(!!a.is_synced) - Number(!!b.is_synced) || (b.last_used_at ?? 0) - (a.last_used_at ?? 0),
    );
