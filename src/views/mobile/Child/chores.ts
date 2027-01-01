import type { ChoreRepeat } from "../../../services/apiChildMoney";

export const CHORE_REPEATS: { value: ChoreRepeat; label: string }[] = [
  { value: "", label: "Один раз" },
  { value: "day", label: "Щодня" },
  { value: "week", label: "Щотижня" },
];

export const choreRepeatLabel = (repeat: ChoreRepeat) => CHORE_REPEATS.find((r) => r.value === repeat)?.label ?? "";
