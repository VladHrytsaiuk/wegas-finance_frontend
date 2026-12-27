import styled from "styled-components";

import type { Counterparty } from "../../types";
import { useAccountBank } from "../accountBank";
import { CounterpartyTile } from "../counterpartyTile";
import { Meta } from "./Group";

// Вибране значення праворуч у рядку форми: рахунок із банком, контрагент із логотипом.

const Under = styled.small`
  display: block;
  font-size: 13px;
  color: var(--m-label-2);
`;

const WithLogo = styled(Meta)`
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  min-width: 0;
`;

export function AccountValue({ account, empty = "Оберіть" }: { account?: { name: string; type?: string; bank_name?: string; icon?: string }; empty?: string }) {
  const bank = useAccountBank()(account);
  return (
    <Meta data-picked="">
      {account?.name ?? empty}
      {bank && <Under data-bank="">{bank}</Under>}
    </Meta>
  );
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
