import { addDays, format } from "date-fns";
import { uk } from "date-fns/locale";

import type { Account } from "../../../services/apiAccounts";
import type { User } from "../../../types";

// Подарунок до дати: вибрані люди бачать суму витрати й «Сюрприз», а решту — у вибраний день.

export interface Surprise {
  people: string[];
  /** День, коли все відкриється: «2027-02-14». */
  until: string;
}

interface Kept {
  surprise_for?: string;
  surprise_until?: string;
}

const day = (shift = 0) => format(addDays(new Date(), shift), "yyyy-MM-dd");

export const firstDay = () => day(1);
export const lastDay = () => day(365);
export const usualDay = () => day(7);

/** Чинний сюрприз операції; після вибраного дня його вже немає. */
export const surpriseOf = (tx: Kept): Surprise | null =>
  tx.surprise_for && tx.surprise_until && tx.surprise_until > day()
    ? { people: tx.surprise_for.split(","), until: tx.surprise_until }
    : null;

/**
 * Від кого можна сховати: власник рахунку однаково побачить покупку в банку.
 * Старий сервер сюрпризів не вміє і показав би подарунок усім: його видно з того, що в рахунку немає поля visibility.
 */
export const surprisePeople = <T extends Pick<User, "id">>(users: T[], myId?: string, account?: Pick<Account, "user_id" | "visibility">) =>
  account?.visibility === undefined ? [] : users.filter((u) => u.id !== myId && u.id !== account.user_id);

/** «14 лютого», а для іншого року «14 лютого 2028». */
export const surpriseDay = (until: string) => {
  const date = new Date(`${until}T12:00:00`);
  return format(date, date.getFullYear() === new Date().getFullYear() ? "d MMMM" : "d MMMM yyyy", { locale: uk });
};
