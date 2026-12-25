import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { HiChevronDown, HiChevronUp } from "react-icons/hi2";
import styled from "styled-components";

import { updateMobileAccountsOrderApi, type Account } from "../../../services/apiAccounts";
import { AccountTile } from "../../../mobile/accountTile";
import { ACCOUNT_SECTIONS, accountSection } from "../../../mobile/accountSection";
import { Group, Section } from "../../../mobile/ui/Group";
import { Sheet, SheetTextButton } from "../../../mobile/ui/Sheet";

// Свій порядок рахунків: стрілки вгору/вниз, «Готово» зберігає. Рахунки стоять у
// тих самих групах, що й на екрані, і рухаються лише всередині своєї групи.

const Line = styled.div`
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 52px;
  padding: 6px 8px 6px 16px;

  & + &::before {
    content: "";
    position: absolute;
    top: 0;
    right: 0;
    left: 64px;
    height: 0.5px;
    background: var(--m-separator);
  }
`;

const Name = styled.span`
  flex: 1;
  min-width: 0;
  font-size: 16px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
`;

const Arrow = styled.button`
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border: none;
  background: none;
  color: var(--m-accent);
  cursor: pointer;

  &:disabled {
    color: var(--m-label-3);
    cursor: default;
  }
`;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  accounts: Account[];
}

export function AccountsOrderSheet({ open, onOpenChange, accounts }: Props) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState(accounts);

  const save = useMutation({
    mutationFn: updateMobileAccountsOrderApi,
    onSuccess: (_, ids) => {
      queryClient.setQueryData(["me"], (current: { mobile_accounts_order?: string } | undefined) =>
        current ? { ...current, mobile_accounts_order: JSON.stringify(ids) } : current,
      );
      toast.success("Порядок рахунків збережено");
      onOpenChange(false);
    },
    onError: () => toast.error("Не вдалося зберегти порядок рахунків"),
  });

  // Група з одного рахунку впорядкування не потребує.
  const sections = ACCOUNT_SECTIONS.map((s) => ({ ...s, accounts: draft.filter((a) => accountSection(a) === s.key) })).filter(
    (s) => s.accounts.length > 1,
  );

  const swap = (a: Account, b: Account) => setDraft(draft.map((item) => (item.id === a.id ? b : item.id === b.id ? a : item)));
  const dirty = draft.some((a, i) => a.id !== accounts[i]?.id);

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Порядок рахунків"
      trailing={
        <SheetTextButton type="button" $bold disabled={!dirty || save.isPending} onClick={() => save.mutate(draft.map((a) => a.id))}>
          Готово
        </SheetTextButton>
      }
    >
      {sections.map((section) => (
        <Section key={section.key} caption={section.caption}>
          <Group>
            {section.accounts.map((account, index) => {
              const above = section.accounts[index - 1];
              const below = section.accounts[index + 1];
              return (
                <Line key={account.id}>
                  <AccountTile account={account} size={32} />
                  <Name>{account.name}</Name>
                  <Arrow type="button" aria-label={`Вище: ${account.name}`} disabled={!above} onClick={() => swap(account, above)}>
                    <HiChevronUp size={22} aria-hidden="true" />
                  </Arrow>
                  <Arrow type="button" aria-label={`Нижче: ${account.name}`} disabled={!below} onClick={() => swap(account, below)}>
                    <HiChevronDown size={22} aria-hidden="true" />
                  </Arrow>
                </Line>
              );
            })}
          </Group>
        </Section>
      ))}
    </Sheet>
  );
}
