import { type ReactNode } from "react";
import {
  HiOutlineArrowDownLeft,
  HiOutlineArrowPath,
  HiOutlineArrowsRightLeft,
  HiOutlineArrowUpRight,
  HiOutlineBanknotes,
  HiOutlineBuildingLibrary,
  HiOutlineBuildingOffice2,
  HiOutlineChartBarSquare,
  HiOutlineClock,
  HiOutlineCube,
  HiOutlineCubeTransparent,
  HiOutlineCurrencyDollar,
  HiOutlineDocumentText,
  HiOutlineGlobeAlt,
  HiOutlineHomeModern,
  HiOutlineMinusCircle,
  HiOutlinePlusCircle,
  HiOutlineQueueList,
  HiOutlineReceiptPercent,
  HiOutlineScale,
  HiOutlineSparkles,
  HiOutlineSquares2X2,
  HiOutlineWallet,
} from "react-icons/hi2";
import styled from "styled-components";

import type { AssetClass, InvestAccountKind, InvestCurrency, InvestSlice, OperationType } from "../../../services/apiInvest";
import { desk } from "../../../desktop/pane";
import { useBanks } from "../../../hooks/useBanks";
import { useShopLogo } from "../../../hooks/useShopLogo";
import { bankLogoOf, findBank } from "../../../mobile/bankLogo";
import { Meta } from "../../../mobile/ui/Group";
import { WithLogo } from "../../../mobile/ui/PickedValue";
import { Segmented } from "../../../mobile/ui/Segmented";
import { Tile } from "../../../mobile/ui/Tile";
import { classColor, isNegative, isZero, percent, signed } from "./format";
import { useInvestCurrency, usePlaces, useSaveInvestSettings } from "./useInvest";

// Дрібні частини екранів інвестицій: плитки, суми змін, смуга часток.

const CLASS_ICON: Record<AssetClass, ReactNode> = {
  bonds: <HiOutlineDocumentText size={20} />,
  stocks: <HiOutlineChartBarSquare size={20} />,
  crypto: <HiOutlineCubeTransparent size={20} />,
  cash: <HiOutlineBanknotes size={20} />,
  deposits: <HiOutlineBuildingLibrary size={20} />,
  funds: <HiOutlineSquares2X2 size={20} />,
  metals: <HiOutlineScale size={20} />,
  property: <HiOutlineHomeModern size={20} />,
  other: <HiOutlineCube size={20} />,
};

export const ClassTile = ({ type, size }: { type: AssetClass; size?: number }) => (
  <Tile icon={CLASS_ICON[type] ?? CLASS_ICON.other} tint="gray" size={size} />
);

const ACCOUNT_ICON: Record<InvestAccountKind, ReactNode> = {
  bank: <HiOutlineBuildingLibrary size={20} />,
  broker: <HiOutlineBuildingOffice2 size={20} />,
  exchange: <HiOutlineArrowsRightLeft size={20} />,
  wallet: <HiOutlineWallet size={20} />,
  other: <HiOutlineBanknotes size={20} />,
};

export function InvestAccountTile({ account, size }: { account: { kind: InvestAccountKind; institution: string }; size?: number }) {
  const { data: places } = usePlaces();
  const banks = useBanks();
  const shopLogo = useShopLogo();
  const name = account.institution.trim().toLowerCase();
  const own = name ? places?.find((p) => p.name.toLowerCase() === name)?.logo : "";
  // Той самий логотип, що вже є в контрагента з такою назвою, вдруге не завантажують.
  const logo = own || shopLogo(account.institution) || (account.kind === "bank" ? bankLogoOf(findBank(banks, account.institution)) : null);
  return <Tile logo={logo} icon={ACCOUNT_ICON[account.kind]} tint="gray" size={size} />;
}

/** Обраний рахунок у рядку: логотип і назва, як у рахунків бюджету. */
export function InvestAccountValue({ account, name, empty = "Оберіть" }: { account?: { name: string; kind: InvestAccountKind; institution: string }; name?: string; empty?: string }) {
  if (!account) return <Meta data-picked="">{name || empty}</Meta>;
  return (
    <WithLogo data-picked="">
      <InvestAccountTile account={account} size={24} />
      <span>{account.name}</span>
    </WithLogo>
  );
}

const OPERATION_ICON: Record<OperationType, ReactNode> = {
  deposit: <HiOutlineArrowDownLeft size={20} />,
  withdraw: <HiOutlineArrowUpRight size={20} />,
  buy: <HiOutlinePlusCircle size={20} />,
  sell: <HiOutlineMinusCircle size={20} />,
  redemption: <HiOutlineClock size={20} />,
  coupon: <HiOutlineBanknotes size={20} />,
  dividend: <HiOutlineBanknotes size={20} />,
  interest: <HiOutlineBanknotes size={20} />,
  fee: <HiOutlineReceiptPercent size={20} />,
  tax: <HiOutlineReceiptPercent size={20} />,
  fx: <HiOutlineCurrencyDollar size={20} />,
  swap: <HiOutlineArrowsRightLeft size={20} />,
  staking: <HiOutlineSparkles size={20} />,
  transfer: <HiOutlineArrowsRightLeft size={20} />,
  split: <HiOutlineQueueList size={20} />,
  opening: <HiOutlineArrowPath size={20} />,
  coins_in: <HiOutlineArrowDownLeft size={20} />,
  coins_out: <HiOutlineArrowUpRight size={20} />,
};
const operationIcon = (type: OperationType) => OPERATION_ICON[type] ?? <HiOutlineGlobeAlt size={20} />;

export const OperationTile = ({ type, incoming, size }: { type: OperationType; incoming?: boolean; size?: number }) => (
  <Tile icon={operationIcon(type)} tint={incoming ? "green" : "gray"} size={size} />
);

/** Зелений — прибуток. Мінус видно зі знака: тривожного червоного не треба. */
export const Change = styled.span<{ $value: string | number }>`
  color: ${(p) => (isZero(p.$value) || isNegative(p.$value) ? "var(--m-label-2)" : "var(--m-accent)")};
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
`;

export const Gain = ({ value, currency, share }: { value: string; currency: string; share?: string | null }) => (
  <Change $value={value}>
    {signed(value, currency)}
    {share && !isZero(share) ? ` (${percent(share.replace("-", ""))})` : ""}
  </Change>
);

export const Big = styled.p`
  margin: 2px 0 0;
  font-size: clamp(38px, 12.4vw, 56px);
  line-height: 1.08;
  font-weight: 650;
  letter-spacing: -0.045em;
  white-space: nowrap;

  ${desk} {
    font-size: 48px;
  }

  small {
    font-size: 0.5em;
    letter-spacing: -0.02em;
    color: var(--m-label-2);
  }
`;

export const Label = styled.p`
  margin: 0;
  font-size: 15px;
  color: var(--m-label-2);
`;

/** Речення під головною цифрою. */
export const Lead = styled.p`
  margin: 0;
  font-size: 16px;
  line-height: 1.45;
  color: var(--m-label-2);
  text-wrap: pretty;

  strong {
    font-weight: 600;
    color: var(--m-label);
  }

  ${desk} {
    font-size: 15px;
  }
`;

export const Stack = styled.div<{ $gap?: number }>`
  display: flex;
  flex-direction: column;
  gap: ${(p) => p.$gap ?? 12}px;
`;

/** Кілька чисел поруч: підпис зверху, значення під ним. */
export const Facts = styled.dl`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(128px, 1fr));
  gap: 16px 20px;
  margin: 0;

  dt {
    font-size: 14px;
    line-height: 1.3;
    color: var(--m-label-2);
  }

  dd {
    margin: 2px 0 0;
    font-size: 20px;
    line-height: 1.25;
    font-weight: 600;
    letter-spacing: -0.02em;
  }

  dd small {
    display: block;
    margin-top: 2px;
    font-size: 13px;
    font-weight: 400;
    letter-spacing: 0;
    line-height: 1.35;
    color: var(--m-label-2);
  }
`;

const Bar = styled.div`
  display: flex;
  gap: 2px;
  height: 14px;
  border-radius: 7px;
  overflow: hidden;

  i {
    min-width: 3px;
  }
`;

/** Смуга часток: з чого складається портфель. Назви й відсотки — у списку під нею. */
export function ShareBar({ slices, color = (s) => classColor(s.key) }: { slices: InvestSlice[]; color?: (slice: InvestSlice, index: number) => string }) {
  const shown = slices.filter((s) => Number(s.share) > 0);
  if (shown.length === 0) return null;
  return (
    <Bar role="img" aria-label={shown.map((s) => `${s.name} ${percent(s.share)}`).join(", ")}>
      {shown.map((s, i) => (
        <i key={s.key} style={{ flex: `${Number(s.share)} 1 0`, background: color(s, i) }} />
      ))}
    </Bar>
  );
}

export const Dot = styled.i`
  flex-shrink: 0;
  width: 10px;
  height: 10px;
  border-radius: 3px;
`;

/** Плашка-пояснення: чому щось варто зробити або що числа неповні. */
export const Notice = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 14px 16px;
  border-radius: var(--m-radius-group);
  background: var(--m-surface);
  font-size: 15px;
  line-height: 1.45;
  color: var(--m-label-2);
  text-wrap: pretty;

  strong {
    font-weight: 600;
    color: var(--m-label);
  }

  ${desk} {
    font-size: 14px;
  }
`;

const CURRENCIES: { value: InvestCurrency; label: string }[] = [
  { value: "UAH", label: "₴" },
  { value: "USD", label: "$" },
  { value: "EUR", label: "€" },
];

const Pick = styled.div`
  flex-shrink: 0;

  button {
    min-width: 40px;
  }
`;

/** У чому рахувати: перемикає всі екрани простору одразу. */
export function CurrencySwitch() {
  const currency = useInvestCurrency();
  const save = useSaveInvestSettings();
  if (!currency) return null;
  return (
    <Pick data-toolbar="">
      <Segmented label="Валюта, у якій показувати суми" value={currency} onChange={(value) => value !== currency && save.mutate({ currency: value })} options={CURRENCIES} />
    </Pick>
  );
}
