import { plural } from "../../../mobile/plural";
import type { Advice } from "../../../services/apiHasyk";
import type { HasykWhy } from "../Overview/hasykTip";
import { dayName } from "../Overview/serverTips";

// Сервер дає цифри, тут із них складаємо рядок списку й пояснення. Кажемо, що видно
// з операцій і що можна зробити; вирішує людина.

export interface AdviceText {
  title: string;
  subtitle: string;
  value: string;
  /** Повне речення вгорі пояснення. */
  headline: string;
  why: HasykWhy;
  action?: { label: string; to?: string; limit?: boolean };
}

type Money = (minor: number, currency: string, cents?: boolean) => string;

const REPEAT: Record<string, string> = { week: "Щотижня", month: "Щомісяця", quarter: "Щокварталу", year: "Щороку" };
const purchases = (n: number) => `${n} ${plural(n, "покупка", "покупки", "покупок")}`;

/** Чому категорія виросла: купують частіше, дорожче чи і те, і те. */
export function growthReason(a: Pick<Advice, "amount" | "usual" | "count" | "count_usual">) {
  const often = (a.count ?? 0) / Math.max(a.count_usual ?? 0, 1);
  const dear = a.amount / Math.max(a.usual, 1) / Math.max(often, 0.01);
  if (often >= 1.15 && dear >= 1.15) return "Купуєте частіше й дорожче";
  return often >= dear ? "Купуєте частіше" : "Купуєте дорожче";
}

export function adviceText(a: Advice, money: Money, own: boolean): AdviceText {
  const sum = (minor: number) => money(minor, a.currency);
  const price = (minor: number) => money(minor, a.currency, true);
  const count = a.count ?? 0;
  switch (a.kind) {
    case "over":
      return {
        title: `Ліміт «${a.name}»`,
        subtitle: `Перевищено три місяці поспіль: ${sum(a.usual)} замість ${sum(a.amount)}`,
        value: `+${sum(a.usual - a.amount)}`,
        headline: `Ліміт «${a.name}» перевищено три місяці поспіль`,
        why: {
          text: "Якщо ця сума для вас звична, підніміть ліміт: тоді він попереджатиме вчасно. Якщо завелика, подивіться, на що пішло.",
          facts: [["Ліміт на місяць", sum(a.amount)], ["Виходить у середньому", sum(a.usual)]],
        },
        action: { label: "До ліміту", to: `/budgets/${a.ref_id}` },
      };
    case "grown": {
      const average = (monthly: number, times: number) => sum((monthly * 3) / Math.max(times, 1));
      return {
        title: a.name,
        subtitle: `${sum(a.amount)} на місяць, було ${sum(a.usual)}. ${growthReason(a)}`,
        value: `+${sum(a.save)}`,
        headline: `«${a.name}»: на ${sum(a.save)} більше щомісяця`,
        why: {
          text: "Порівняв останні три місяці з трьома попередніми. Пора року теж могла додати.",
          facts: [
            ["Тепер на місяць", sum(a.amount)],
            ["Було на місяць", sum(a.usual)],
            ["Покупок за три місяці", `${count}, було ${a.count_usual ?? 0}`],
            ["Середня покупка", `${average(a.amount, count)}, була ${average(a.usual, a.count_usual ?? 0)}`],
          ],
          operations: a.operations,
        },
        action: own && !a.limited ? { label: "Поставити ліміт", limit: true } : { label: "Усі витрати", to: `/statistics/category/${a.ref_id}?period=custom&from=${a.from}&to=${a.to}` },
      };
    }
    case "cheaper":
      return {
        title: "Дешевше в іншому магазині",
        subtitle: `${count} ${plural(count, "товар", "товари", "товарів")}, найбільше «${a.lines[0]?.title}»`,
        value: `до −${sum(a.save)}`,
        headline: `Ті самі товари можуть коштувати на ${sum(a.save)} менше щомісяця`,
        why: {
          text: "Порівняв ціни однакових товарів із ваших чеків за три місяці. Дорогу не враховано: є сенс, якщо інший магазин вам по дорозі.",
          facts: [],
          lines: {
            title: "Товари, економія на місяць",
            items: a.lines.map((l) => {
              const per = l.unit ? ` за ${l.unit}` : "";
              return { title: l.title, subtitle: `${l.from}: ${price(l.amount)}${per}. ${l.to}: ${price(l.usual)}${per}, ${dayName(l.date!)}`, value: `−${sum(l.save)}` };
            }),
          },
        },
      };
    case "small":
      return {
        title: "Дрібні покупки",
        subtitle: `${purchases(count)} за 30 днів, кожна до ${sum(a.usual)}`,
        value: sum(a.amount),
        headline: `${purchases(count)} до ${sum(a.usual)} склалися в ${sum(a.amount)}`,
        why: {
          text: "Склав усі покупки до цієї суми за 30 днів. Проїзду, ліків, підписок і обовʼязкових платежів тут немає.",
          facts: [["У середньому за раз", sum(a.amount / Math.max(count, 1))]],
          lines: { title: "Де найбільше", items: a.lines.map((l) => ({ title: l.title, subtitle: purchases(l.count ?? 0), value: sum(l.amount) })) },
          operations: a.operations,
        },
      };
    case "subscriptions": {
      const raised = a.lines.filter((l) => l.usual > 0);
      return {
        title: "Підписки",
        subtitle: raised.length ? `За рік, усіх ${count}. Подорожчала «${raised[0].title}»` : `За рік, усіх ${count}`,
        value: sum(a.amount),
        headline: `Підписки коштують ${sum(a.amount)} на рік`,
        why: {
          text: "Склав регулярні платежі з категорії підписок. Перегляньте, чи всіма ще користуєтесь.",
          facts: [["У середньому на місяць", sum(a.amount / 12)]],
          lines: {
            title: "Підписки",
            items: a.lines.map((l) => ({ title: l.title, subtitle: [REPEAT[l.repeat ?? ""], l.usual > 0 && `було ${price(l.usual)}`].filter(Boolean).join(", "), value: price(l.amount) })),
          },
        },
        action: { label: "До платежів", to: "/payments" },
      };
    }
    case "fees":
      return {
        title: "Комісії банку",
        subtitle: `За три місяці, разів: ${count}`,
        value: sum(a.amount),
        headline: `За три місяці банки взяли ${sum(a.amount)} комісій`,
        why: {
          text: "Перегляньте, за що саме: часто без комісії можна обійтися іншою карткою, переказом чи банкоматом.",
          facts: [["Скільки разів", String(count)]],
          operations: a.operations,
        },
      };
    case "loan":
      return {
        title: `Кредит «${a.name}»`,
        subtitle: `Ще один платіж зараз, ${sum(a.amount)}, зменшить переплату`,
        value: `−${sum(a.save)}`,
        headline: `«${a.name}»: переплата може бути на ${sum(a.save)} меншою`,
        why: {
          text: "Порахував за графіком, що буде, якщо сьогодні достроково внести ще один платіж і скоротити строк. Спершу переконайтеся, що лишається запас на непередбачене, а умови уточніть у банку.",
          facts: [["Внести зараз", sum(a.amount)], ["Переплата менша на", sum(a.save)], ["Останній платіж", `${monthYear(a.to!)}, а не ${monthYear(a.from!)}`]],
        },
        action: { label: "До кредиту", to: `/loans/${a.ref_id}` },
      };
  }
}

const monthYear = (day: string) => `${day.slice(5, 7)}.${day.slice(0, 4)}`;
