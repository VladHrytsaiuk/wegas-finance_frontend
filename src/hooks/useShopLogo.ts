import { useQuery } from "@tanstack/react-query";

import { getCounterpartiesApi } from "../services/apiCounterparties";

// Логотип за назвою: той, що вже є в контрагента сім'ї, інакше вбудований.

const BUILT_IN: Record<string, string> = { "дія": "diya.svg", diia: "diya.svg" };

export function useShopLogo() {
  const { data } = useQuery({ queryKey: ["counterparties"], queryFn: getCounterpartiesApi });
  return (name: string): string | null => {
    const key = name.trim().toLowerCase();
    if (!key) return null;
    const known = Array.isArray(data) ? data.find((cp) => cp.logo && cp.name.trim().toLowerCase() === key) : undefined;
    return known?.logo || BUILT_IN[key] || null;
  };
}
