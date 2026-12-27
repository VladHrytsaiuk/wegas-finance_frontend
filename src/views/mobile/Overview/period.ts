import { format } from "date-fns";
import { enUS, uk } from "date-fns/locale";

import { periodRange, type Range } from "../Statistics/statistics";

/** Огляд рахує ті самі «Останні 30 днів», з яких починається «Статистика». */
export const last30Days = (): Range => periodRange("30d", { from: "", to: "" });

export const LAST_30_DAYS = "за 30 днів";

/** «за грудень»: ліміти бюджетів місячні. */
export const thisMonth = (language: string) => `за ${format(new Date(), "LLLL", { locale: language === "uk" ? uk : enUS })}`;
