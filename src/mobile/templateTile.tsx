import { useQuery } from "@tanstack/react-query";
import { HiArrowsRightLeft } from "react-icons/hi2";

import { getCategoriesApi } from "../services/apiCategories";
import { getCounterpartiesApi } from "../services/apiCounterparties";
import type { Category, Counterparty } from "../types";
import { CounterpartyTile } from "./counterpartyTile";
import { Tile } from "./ui/Tile";

interface TemplateLike {
  title: string;
  type?: string;
  category_id?: string;
  counterparty_id?: string;
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Плитка регулярного платежу: логотип того, кому платять, інакше іконка категорії.
 * Контрагента могли не вказати, але назвати платіж так само: «YouTube».
 */
export function TemplateTile({ template: t, size = 36 }: { template: TemplateLike; size?: number }) {
  const { data: counterparties = [] } = useQuery({ queryKey: ["counterparties"], queryFn: getCounterpartiesApi });
  const { data: categories = [] } = useQuery({ queryKey: ["categories"], queryFn: getCategoriesApi });

  if (t.type === "transfer") return <Tile icon={<HiArrowsRightLeft size={Math.round(size * 0.57)} />} size={size} />;
  const cp = (counterparties as Counterparty[]).find((c) => (t.counterparty_id ? c.id === t.counterparty_id : !!c.logo && same(c.name, t.title)));
  if (cp?.logo) return <CounterpartyTile cp={cp} size={size} />;
  const category = (categories as Category[]).find((c) => c.id === t.category_id);
  return <Tile iconName={category?.icon} color={category?.color} size={size} />;
}
