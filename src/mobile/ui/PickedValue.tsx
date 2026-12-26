import styled from "styled-components";

import type { Counterparty } from "../../types";
import { useAccountBank } from "../accountBank";
import { CounterpartyTile } from "../counterpartyTile";
import { Meta } from "./Group";

// Вибране значення праворуч у рядку форми: рахунок із банком, контрагент із логотипом.

const Bank = styled.small`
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
      {bank && <Bank data-bank="">{bank}</Bank>}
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
