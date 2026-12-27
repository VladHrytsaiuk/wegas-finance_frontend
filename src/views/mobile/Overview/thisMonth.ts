import { format } from "date-fns";
import { enUS, uk } from "date-fns/locale";

/** «за грудень»: той самий підпис на кожному блоці Огляду, що рахує поточний місяць. */
export const thisMonth = (language: string) => `за ${format(new Date(), "LLLL", { locale: language === "uk" ? uk : enUS })}`;
