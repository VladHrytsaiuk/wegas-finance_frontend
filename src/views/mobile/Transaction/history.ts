import { format, isThisYear } from "date-fns";
import { uk } from "date-fns/locale";

import { plural } from "../../../mobile/plural";
import type { HistoryEntry, HistoryField } from "../../../services/apiHistory";
import { formatMoney } from "../../../utils/helpers";
import { surpriseDay } from "./surprise";

// Історія змін словами: назва поля, що було і що стало.

const LABEL: Record<string, string> = {
  type: "Тип",
  amount: "Сума",
  date: "Дата",
  account: "Рахунок",
  category: "Категорія",
  counterparty: "Контрагент",
  note: "Нотатка",
  user_note: "Нотатка",
  tags: "Теги",
  asset: "Актив",
  mileage: "Пробіг",
  liters: "Літри",
  full_tank: "Повний бак",
  is_service: "Планове ТО",
  is_forgiveness: "Прощення боргу",
  surprise: "Сюрприз",
  photos: "Фото",
  items: "Товари",
};

const TYPE: Record<string, string> = {
  expense: "Витрата",
  income: "Дохід",
  transfer: "Переказ",
  transfer_out: "Переказ",
  transfer_in: "Переказ",
  loan_give: "Я позичив",
  loan_repay: "Мені повернули",
  debt_take: "Я взяв у борг",
  debt_repay: "Я повернув",
};

const FLAGS = new Set(["full_tank", "is_service", "is_forgiveness"]);

export const momentText = (at: number) => format(at, isThisYear(at) ? "d MMMM, HH:mm" : "d MMMM yyyy, HH:mm", { locale: uk });

function valueText(field: string, value: string, unit: string | undefined, language: string) {
  if (FLAGS.has(field)) return value ? "Так" : "Ні";
  if (field === "photos") return value;
  if (field === "items") return `${value} ${plural(Number(value), "товар", "товари", "товарів")}`;
  if (!value) return "";
  if (field === "amount" || field === "item") return formatMoney(Number(value), unit || "UAH", language);
  if (field === "date") return momentText(Number(value));
  if (field === "type") return TYPE[value] ?? "Операція";
  if (field === "surprise") return `до ${surpriseDay(value)}`;
  if (field === "mileage") return `${Number(value).toLocaleString("uk-UA")} км`;
  if (field === "liters") return `${Number(value).toLocaleString("uk-UA")} л`;
  if (field === "item_count") return `${value} шт.`;
  return value;
}

export interface Change {
  label: string;
  was: string;
  now: string;
}

export function changeOf(f: HistoryField, language: string): Change {
  const label = LABEL[f.field] ?? `Товар «${f.name ?? ""}»`;
  let was = valueText(f.field, f.was, f.was_unit, language);
  let now = valueText(f.field, f.now, f.now_unit, language);
  // Закритий рахунок сервер не називає, а операції без рахунку не буває.
  if (f.field === "account") {
    was ||= "Закритий рахунок";
    now ||= "Закритий рахунок";
  }
  // Кількість та сама, а самі товари інші.
  if (f.field === "items" && f.was === f.now) was = "";
  return { label, was, now };
}

export const ACTION: Record<HistoryEntry["action"], string> = {
  changed: "Змінено",
  deleted: "Видалено",
  restored: "Повернуто з кошика",
  erased: "Видалено назавжди",
};

/** Один рядок для стрічки: «Категорія: Продукти → Кафе», а коли змін багато — лише назви полів. */
export function summaryOf(entry: HistoryEntry, language: string) {
  if (entry.action !== "changed") return ACTION[entry.action];
  const changes = entry.fields.map((f) => changeOf(f, language));
  if (changes.length !== 1) {
    const labels = [...new Set(entry.fields.map((f, i) => (f.name ? "Товари" : changes[i].label)))];
    const shown = labels.slice(0, 3).join(", ");
    return `Змінено: ${shown}${labels.length > 3 ? ` і ще ${labels.length - 3}` : ""}`;
  }
  const { label, was, now } = changes[0];
  if (was && now) return `${label}: ${was} → ${now}`;
  return now ? `${label}: ${now}` : `${label}: ${was}, прибрано`;
}
