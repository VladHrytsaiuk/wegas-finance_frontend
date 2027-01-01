import { useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { format, parseISO } from "date-fns";
import { uk } from "date-fns/locale";

/** «28 січня», а не цього року — «28 січня 2028». */
export const dayText = (day: string) => {
  const date = parseISO(day);
  return format(date, date.getFullYear() === new Date().getFullYear() ? "d\u00a0MMMM" : "d\u00a0MMMM yyyy", { locale: uk });
};

export const today = () => format(new Date(), "yyyy-MM-dd");

/** Повідомлення сервера показуємо, лише якщо воно для людини. */
export const loanError = (error: unknown, fallback: string) => {
  const text = (isAxiosError(error) && error.response?.data?.error) || "";
  return /[а-яіїєґ]/i.test(text) ? (text as string) : fallback;
};

/** Кредит видно і в платежах, і в нагадуваннях; дострокове погашення ще й змінює рахунок. */
export function useLoanRefresh() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all(["loans", "templates", "reminders", "transactions", "accounts", "account", "stats"].map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
}
