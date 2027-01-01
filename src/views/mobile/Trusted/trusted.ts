import { format } from "date-fns";
import { uk } from "date-fns/locale";

import { plural } from "../../../mobile/plural";
import type { TrustedGiven, TrustedReceived } from "../../../services/apiTrusted";

export const WAITS = [0, 1, 3, 7, 14, 30];

const days = (n: number) => `${n} ${plural(n, "день", "дні", "днів")}`;

export const waitLabel = (wait: number) => (wait === 0 ? "Одразу" : `Через ${days(wait)}`);

/** «9 січня о 14:30». */
export const momentText = (at: number) => format(at, "d\u00a0MMMM 'о'\u00a0HH:mm", { locale: uk });

export const givenText = (t: TrustedGiven) => {
  if (t.state === "waiting") return `Просить доступ. Відкриється ${momentText(t.opens_at)}`;
  const what = [t.invest && "інвестиції", t.accounts && "закриті рахунки", t.note && "записка"].filter(Boolean).join(", ");
  const how = t.state === "open" ? "Відкрито" : `Відкриється через ${days(t.wait_days)} після запиту`;
  return `${how}: ${what}`;
};

export const receivedText = (t: TrustedReceived) => {
  if (t.state === "open") return "Відкрито для перегляду";
  if (t.state === "waiting") return `Відкриється ${momentText(t.opens_at)}`;
  return t.declined_at ? "Власник закриває доступ" : `Відкриється через ${days(t.wait_days)} після запиту`;
};
