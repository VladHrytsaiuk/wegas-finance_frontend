import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import { HiChevronRight } from "react-icons/hi2";
import styled from "styled-components";

import { useSettings } from "../../context/SettingsContext";
import { useMoneyScope } from "../../hooks/useMoneyScope";
import { getAccountsApi, setOutOfTotalApi, type Account } from "../../services/apiAccounts";
import { formatMoney } from "../../utils/helpers";
import { balanceText, useAmountsHidden } from "../../utils/privacy";
import { ACCOUNT_SECTIONS, accountSection } from "../accountSection";
import { AccountTile } from "../accountTile";
import { plural } from "../plural";
import { Switch } from "./Field";
import { Group, Row, Section } from "./Group";
import { PrimaryButton, Sheet } from "./Sheet";

const Open = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 44px;
  margin: -6px 0 -10px;
  padding: 0;
  border: none;
  background: none;
  color: var(--m-label-2);
  font: inherit;
  font-size: 15px;
  cursor: pointer;

  @media (hover: hover) {
    &:hover {
      color: var(--m-label);
    }
  }
`;

const Hint = styled.p`
  margin: 0;
  font-size: 15px;
  line-height: 1.4;
  color: var(--m-label-2);
  text-wrap: pretty;
`;

/** Скільки рахунків у загальній сумі; натиск дає вибрати, які саме. */
export function TotalAccounts() {
  const [open, setOpen] = useState(false);
  const { owner } = useMoneyScope();
  const { language } = useSettings();
  useAmountsHidden();
  const queryClient = useQueryClient();
  const { data: accounts = [] } = useQuery({ queryKey: ["accounts"], queryFn: getAccountsApi });
  const list = accounts.filter((a) => !a.is_group && !a.is_archived && (!owner || a.user_id === owner));

  const toggle = useMutation({
    mutationFn: ({ id, out }: { id: string; out: boolean }) => setOutOfTotalApi(id, out),
    onMutate: async ({ id, out }) => {
      await queryClient.cancelQueries({ queryKey: ["accounts"] });
      queryClient.setQueryData<Account[]>(["accounts"], (all) => all?.map((a) => (a.id === id ? { ...a, out_of_total: out } : a)));
    },
    onError: (_error, { id, out }) => {
      queryClient.setQueryData<Account[]>(["accounts"], (all) => all?.map((a) => (a.id === id ? { ...a, out_of_total: !out } : a)));
      toast.error("Не вдалося зберегти вибір");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["accounts"] });
      queryClient.invalidateQueries({ queryKey: ["stats", "balance"] });
    },
  });

  if (list.length < 2 || list.some((a) => a.out_of_total === undefined)) return null;
  const counted = list.filter((a) => !a.out_of_total).length;

  return (
    <>
      <Open type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {counted === list.length ? "Усі рахунки" : `${counted} з ${list.length} ${plural(list.length, "рахунку", "рахунків", "рахунків")}`}
        <HiChevronRight size={14} aria-hidden="true" />
      </Open>
      <Sheet
        open={open}
        onOpenChange={setOpen}
        title="Що рахувати в сумі"
        hideCancel
        footer={
          <PrimaryButton type="button" onClick={() => setOpen(false)}>
            Готово
          </PrimaryButton>
        }
      >
        <Hint>Вимкніть відкладене чи валюту: рахунок лишиться у списках, але в загальну суму не входитиме.</Hint>
        {ACCOUNT_SECTIONS.map((section) => {
          const inSection = list.filter((a) => accountSection(a) === section.key);
          return (
            inSection.length > 0 && (
              <Section key={section.key} caption={section.caption}>
                <Group>
                  {inSection.map((a) => (
                    <Row
                      key={a.id}
                      leading={<AccountTile account={a} />}
                      title={a.name}
                      subtitle={balanceText(formatMoney(a.balance, a.currency, language))}
                      trailing={<Switch checked={!a.out_of_total} onChange={(on) => toggle.mutate({ id: a.id, out: !on })} label={a.name} />}
                    />
                  ))}
                </Group>
              </Section>
            )
          );
        })}
      </Sheet>
    </>
  );
}
