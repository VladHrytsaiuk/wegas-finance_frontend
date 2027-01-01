import { useSettings } from "../../../context/SettingsContext";
import { formatMoney } from "../../../utils/helpers";

/** Сума у валюті підсумку мовою застосунку. */
export function useRecapMoney() {
  const { language } = useSettings();
  return (minor: number, currency: string) => formatMoney(minor, currency, language, false);
}
