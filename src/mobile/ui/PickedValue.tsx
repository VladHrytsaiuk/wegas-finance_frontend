import { useQuery } from "@tanstack/react-query";
import styled from "styled-components";

import type { Counterparty } from "../../types";
import { useBanks } from "../../hooks/useBanks";
import { getAccountsApi } from "../../services/apiAccounts";
import { useAccountBank } from "../accountBank";
import type { AccountLike } from "../accountSection";
import { AccountTile } from "../accountTile";
import { bankLogo } from "../bankLogo";
import { CounterpartyTile } from "../counterpartyTile";
import { Meta } from "./Group";

// Вибране значення праворуч у рядку форми: рахунок і контрагент із логотипом.

const Under = styled.small`
  display: block;
  font-size: 13px;
  color: var(--m-label-2);
`;

export const WithLogo = styled(Meta)`
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  min-width: 0;
  /* Довга назва у два рядки тримається логотипа, а не правого краю. */
  text-align: left;
`;

const Hidden = styled.span`
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
`;

type AccountInfo = AccountLike & { name: string };

/** Рахунок так само, як контрагент: логотип і назва. Банк словами видно, лише коли логотипа в нього немає. */
export function AccountValue({ account, empty = "Оберіть" }: { account?: AccountInfo; empty?: string }) {
  const bank = useAccountBank()(account);
  const banks = useBanks();
  if (!account) return <Meta data-picked="">{empty}</Meta>;
  return (
    <WithLogo data-picked="">
      <AccountTile account={account} size={24} />
      <span>
        {account.name}
        {bank && (bankLogo(account, banks) ? <Hidden data-bank="">{bank}</Hidden> : <Under data-bank="">{bank}</Under>)}
      </span>
    </WithLogo>
  );
}

/** Коли сервер дав лише назву рахунку: решту беремо зі списку рахунків. */
export function NamedAccountValue({ id, name, empty }: { id?: string | null; name?: string; empty?: string }) {
  const { data: accounts = [] } = useQuery({ queryKey: ["accounts"], queryFn: getAccountsApi, enabled: !!(id || name) });
  const named = accounts.filter((a) => (id ? a.id === id : a.name === name));
  if (named.length !== 1) return <Meta data-picked="">{name || empty}</Meta>;
  return <AccountValue account={{ ...named[0], name: name || named[0].name }} />;
}

export function CounterpartyValue({ cp, empty = "Необовʼязково" }: { cp?: Pick<Counterparty, "name" | "logo" | "icon" | "type"> | null; empty?: string }) {
  if (!cp) return <Meta>{empty}</Meta>;
  return (
    <WithLogo data-picked="">
      <CounterpartyTile cp={cp} size={24} />
      {cp.name}
    </WithLogo>
  );
}

/** Категорія, а під нею розділ: «Здоров'я та догляд» без «Домашні тварини» збиває з пантелику. */
export function CategoryValue({ categories, id, empty = "Оберіть" }: { categories: { id: string; name: string; parent_id?: string | null }[]; id?: string | null; empty?: string }) {
  const category = categories.find((c) => c.id === id);
  const group = categories.find((c) => c.id === category?.parent_id);
  return (
    <Meta data-picked="">
      {category?.name ?? empty}
      {group && <Under>{group.name}</Under>}
    </Meta>
  );
}
