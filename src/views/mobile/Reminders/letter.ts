import type { ReminderItem } from "../../../services/apiReminders";

// Лист собі на майбутнє з подарунка за QR. На сервері це звичайне нагадування,
// але до свого дня текст не показуємо і змінити його не даємо.

export const LETTER = "Лист собі на майбутнє";
export const LETTER_DAY = "2027-12-31";
export const LETTER_SEALED = "Запечатано до 31\u00a0грудня 2027";

export const isLetter = (item: Pick<ReminderItem, "kind" | "title" | "date">) =>
  item.kind === "custom" && item.title === LETTER && item.date === LETTER_DAY;

/** День рахує сервер: годинник телефона лист не відкриє. */
export const letterCame = (item: Pick<ReminderItem, "days">) => item.days <= 0;
