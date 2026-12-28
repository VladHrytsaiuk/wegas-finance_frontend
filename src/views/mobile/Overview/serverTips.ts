import { differenceInCalendarDays, format, parse } from "date-fns";
import { uk } from "date-fns/locale";

import { plural } from "../../../mobile/plural";
import type { HasykServerTip } from "../../../services/apiHasyk";
import type { HasykTip } from "./hasykTip";

// Поради, пораховані сервером: він дає цифри й операції, а тут із них складаємо
// речення і пояснення «Звідки це?».

export const toDate = (day: string) => parse(day, "yyyy-MM-dd", new Date());
export const dayName = (day: string) => format(toDate(day), "d\u00a0MMMM", { locale: uk });

export function whenText(day: string, today = new Date()) {
  const days = differenceInCalendarDays(toDate(day), today);
  return days <= 0 ? "сьогодні" : days === 1 ? "завтра" : dayName(day);
}

const REPEAT: Record<string, string> = { week: "Щотижня", month: "Щомісяця", quarter: "Щокварталу", year: "Щороку" };

type Money = (minor: number, currency: string) => string;

/** balance — та сама сума, але її ховає «око». */
export function serverTip(tip: HasykServerTip, money: Money, balance: Money): HasykTip {
  const sum = (minor: number) => money(minor, tip.currency);
  const { key, operations } = tip;
  switch (tip.kind) {
    case "payment": {
      const lines = tip.lines ?? [];
      const left = balance(tip.left, tip.currency);
      return {
        key,
        pose: "platizh-skoro",
        title: `«${tip.name}» ${whenText(tip.date!)}, а грошей не вистачить`,
        text: `На рахунку «${tip.place}» ${left}, треба ${sum(tip.amount)}.`,
        action: "До рахунку",
        to: `/accounts/${tip.ref_id}`,
        why: {
          text: "Склав регулярні платежі з цього рахунку на найближчі три дні й порівняв із залишком.",
          facts: [...lines.map((l): [string, string] => [`${l.title}, ${whenText(l.date)}`, sum(l.amount)]), ["Разом", sum(tip.amount)], ["Є на рахунку", left]],
        },
      };
    }
    case "pace":
      return {
        key,
        pose: "temp-biudzhetu",
        title: `«${tip.name}»: ліміту вистачить до ${dayName(tip.date!)}`,
        text: `Щоб дотягнути до кінця місяця, тримайтеся ${sum(tip.left)} на день.`,
        action: "До бюджету",
        to: `/budgets/${tip.ref_id}`,
        why: {
          text: "Поділив витрачене на дні місяця, що минули, і порахував, коли з таким темпом скінчиться ліміт.",
          facts: [["Ліміт на місяць", sum(tip.amount)], ["Уже витрачено", sum(tip.usual)], ["Лишилося", sum(tip.amount - tip.usual)]],
          operations,
        },
      };
    case "unusual":
      return {
        key,
        pose: "nezvychno",
        title: `«${tip.name}»: за тиждень ${sum(tip.amount)}`,
        text: `Зазвичай виходить близько ${sum(tip.usual)}.`,
        action: "Показати",
        to: `/statistics/category/${tip.ref_id}?period=custom&from=${tip.date}&to=${format(new Date(), "yyyy-MM-dd")}`,
        why: {
          text: "Порівняв останні сім днів із середнім тижнем за вісім тижнів до них.",
          facts: [["Останні 7 днів", sum(tip.amount)], ["Звичайний тиждень", sum(tip.usual)]],
          operations,
        },
      };
    case "subscription":
      return {
        key,
        pose: "pidpyska",
        title: `Схоже на підписку: «${tip.name}», ${sum(tip.amount)}`,
        text: "У регулярних платежах її немає. Додайте, і я нагадуватиму про списання.",
        action: "До платежів",
        to: "/payments",
        why: {
          text: "Знайшов однакові списання через рівні проміжки часу.",
          facts: [["Як часто", REPEAT[tip.repeat ?? ""] ?? ""], ["Рахунок", tip.place ?? ""], ["Наступне приблизно", dayName(tip.date!)]],
          operations,
        },
      };
    case "price": {
      const per = tip.unit ? ` за ${tip.unit}` : "";
      const times = tip.count ?? 0;
      return {
        key,
        pose: "podorozhchalo",
        title: `Подорожчало: «${tip.name}», ${sum(tip.amount)}${per}`,
        text: `Раніше тут було ${sum(tip.usual)}${per}.`,
        action: "Показати покупку",
        to: `/transactions/${operations[0]?.id}`,
        why: {
          text: `Порівняв ціну в останньому чеку з ${times} ${plural(times, "попередньою покупкою", "попередніми покупками", "попередніми покупками")} цього товару в тому самому магазині.`,
          facts: [["Магазин", tip.place ?? ""], ["Звична ціна", `${sum(tip.usual)}${per}`], [`Ціна ${dayName(tip.date!)}`, `${sum(tip.amount)}${per}`]],
          operations,
        },
      };
    }
  }
}

/** Гроші скінчаться раніше за платіж: таку пораду показуємо перед завданнями. */
export const isUrgentTip = (tip: HasykTip) => tip.pose === "platizh-skoro";
