import type { Pocket, PocketRepeat } from "../../../services/apiChildMoney";

const WEEKDAYS = ["щонеділі", "щопонеділка", "щовівторка", "щосереди", "щочетверга", "щопʼятниці", "щосуботи"];

/** «щосуботи» або «щомісяця»: день тижня видно з дати. */
export const howOften = ({ repeat, next_date }: Pick<Pocket, "repeat" | "next_date">) =>
  repeat === "month" ? "щомісяця" : (WEEKDAYS[new Date(`${next_date}T12:00:00`).getDay()] ?? "щотижня");

export const POCKET_REPEATS: { value: PocketRepeat; label: string }[] = [
  { value: "week", label: "Щотижня" },
  { value: "month", label: "Щомісяця" },
];

/** Звичний день для перших кишенькових; дату можна змінити. */
export const nextSaturday = (from = new Date()) => {
  const day = new Date(from);
  day.setDate(day.getDate() + ((6 - day.getDay() + 7) % 7 || 7));
  return day;
};
