import type { IconType } from "react-icons";
import {
  HiOutlineComputerDesktop,
  HiOutlineCube,
  HiOutlineHome,
  HiOutlineTruck,
} from "react-icons/hi2";
import { MdOutlineChair } from "react-icons/md";
import { addMonths, format } from "date-fns";

import type { Asset } from "../../../types";

// Логіка активів без розмітки: типи, пошук, сортування, гарантія, дати.

export const ASSET_TYPES: { value: string; label: string; Icon: IconType }[] = [
  { value: "electronics", label: "Електроніка", Icon: HiOutlineComputerDesktop },
  { value: "furniture", label: "Меблі", Icon: MdOutlineChair },
  { value: "real_estate", label: "Нерухомість", Icon: HiOutlineHome },
  { value: "car", label: "Транспорт", Icon: HiOutlineTruck },
  { value: "other", label: "Інше", Icon: HiOutlineCube },
];

export const assetType = (type?: string) =>
  ASSET_TYPES.find((t) => t.value === type) ?? {
    value: type ?? "other",
    label: type || "Інше",
    Icon: HiOutlineCube,
  };

export const isCar = (type?: string) => type === "car";
export const isRealEstate = (type?: string) =>
  ["real_estate", "apartment", "house"].includes(type ?? "");
/** Серійний номер і гарантія мають сенс лише для речей. */
export const isThing = (type?: string) => !isCar(type) && !isRealEstate(type);

export type AssetSort =
  | "purchase_date-desc"
  | "purchase_date-asc"
  | "price-desc"
  | "price-asc"
  | "name-asc"
  | "type";

export const ASSET_SORTS: { value: AssetSort; label: string }[] = [
  { value: "purchase_date-desc", label: "Нові покупки" },
  { value: "purchase_date-asc", label: "Старі покупки" },
  { value: "price-desc", label: "Найдорожчі" },
  { value: "price-asc", label: "Найдешевші" },
  { value: "name-asc", label: "Назва (А–Я)" },
  { value: "type", label: "За видом" },
];

/** Скільки річ коштує зараз: продаж, оцінка людини або ціна з урахуванням зносу. */
export const valueNow = (asset: Asset) =>
  asset.current_value ?? asset.stats?.current_value ?? (asset.current_price || asset.price || 0);

/** Фільтр списку за станом. */
export const FOR_SALE = "for-sale";
export const IN_WARRANTY = "warranty";

export const inWarranty = (asset: Asset, now: number) =>
  !asset.is_sold && isThing(asset.type) && (asset.warranty_end ?? 0) > now;

/** Чипи лише для того, що справді є серед активів. */
export function assetFilters(assets: Asset[], now: number): { value: string; label: string }[] {
  const own = assets.filter((a) => !a.is_sold);
  return [
    ...(own.some((a) => a.for_sale) ? [{ value: FOR_SALE, label: "Можна продати" }] : []),
    ...(own.some((a) => inWarranty(a, now)) ? [{ value: IN_WARRANTY, label: "На гарантії" }] : []),
  ];
}

export const matchesFilter = (asset: Asset, filter: string, now: number) =>
  filter === FOR_SALE ? !!asset.for_sale && !asset.is_sold : inWarranty(asset, now);

/** Групи за видом; порядок як у наборі активів, тож найдорожчі види зверху. */
export function groupByType(assets: Asset[]): { label: string; assets: Asset[] }[] {
  const groups = new Map<string, Asset[]>();
  for (const asset of assets) {
    const { label } = assetType(asset.type);
    groups.set(label, [...(groups.get(label) ?? []), asset]);
  }
  return [...groups].map(([label, list]) => ({ label, assets: list }));
}

/** Наступне ТО за даними картки: дата і/або пробіг. */
export function nextService(asset: Asset): string {
  const parts: string[] = [];
  if (asset.service_interval_months && asset.last_service_date) {
    parts.push(dateLabel(addMonths(asset.last_service_date, asset.service_interval_months).getTime()));
  }
  if (asset.service_interval_km && asset.last_service_mileage) {
    parts.push(`${(asset.last_service_mileage + asset.service_interval_km).toLocaleString("uk-UA")}\u00a0км`);
  }
  return parts.join(" або ");
}

/** Після змін активу: сам актив, список і все, що з ним пов'язане. */
export const ASSET_KEYS = ["assets", "asset", "reminders"];
/** Продаж ще й рухає гроші. */
export const SALE_KEYS = [...ASSET_KEYS, "transactions", "transactions-infinite", "accounts", "account", "stats"];

/** value — вартість в одній валюті, щоб долари й гривні порівнювались чесно. */
export function filterAssets(assets: Asset[], query: string, sort: AssetSort, value = valueNow): Asset[] {
  const q = query.trim().toLowerCase();
  return assets
    .filter((a) => !q || a.name.toLowerCase().includes(q))
    .sort((a, b) => {
      switch (sort) {
        case "name-asc":
          return a.name.localeCompare(b.name, "uk");
        case "price-desc":
        case "type":
          return value(b) - value(a);
        case "price-asc":
          return value(a) - value(b);
        case "purchase_date-asc":
          return (a.purchase_date || 0) - (b.purchase_date || 0);
        default:
          return (b.purchase_date || 0) - (a.purchase_date || 0);
      }
    });
}

export interface Warranty {
  percent: number;
  expired: boolean;
  daysLeft: number;
  expiring: boolean;
}

/** Прогрес гарантії від дати покупки до кінця (як calculateWarranty старої сторінки). */
export function warranty(start: number, end: number | undefined, now: number): Warranty | null {
  if (!end || !start) return null;
  const total = end - start;
  const percent = total > 0 ? Math.max(0, Math.min(100, ((now - start) / total) * 100)) : 0;
  const expired = now > end;
  return {
    percent,
    expired,
    daysLeft: Math.max(0, Math.ceil((end - now) / 86_400_000)),
    expiring: !expired && percent > 85,
  };
}

export const dateLabel = (ms?: number | null) =>
  ms ? format(new Date(ms), "dd.MM.yyyy") : "—";

/** Дата для поля type=date: за місцевим часом, без зсуву на добу. */
export const toDateInput = (ms?: number | null) =>
  ms ? format(new Date(ms), "yyyy-MM-dd") : "";

/** Із поля type=date у мілісекунди (полудень — щоб часовий пояс не зсував день). */
export const fromDateInput = (value: string) =>
  value ? new Date(`${value}T12:00:00`).getTime() : 0;

export const assetPhotos = (asset: Asset): { id?: string; path: string }[] => {
  const list: { id?: string; path: string }[] = [...(asset.photos ?? [])];
  if (asset.photo && !list.some((p) => p.path === asset.photo)) {
    list.unshift({ path: asset.photo });
  }
  return list;
};
