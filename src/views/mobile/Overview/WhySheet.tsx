import { useQuery } from "@tanstack/react-query";
import styled from "styled-components";

import { useCategories } from "../../../hooks/Budgets/useBudgets";
import { Amount, Group, Row, Section } from "../../../mobile/ui/Group";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { TxRow } from "../../../mobile/ui/TxRow";
import { getAccountsApi } from "../../../services/apiAccounts";
import type { HasykWhy } from "./hasykTip";

// «Звідки це?»: порада Гасика — це підрахунок, і тут видно, з чого він складається.

const Words = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 15px;
  line-height: 1.45;
  color: var(--m-label-2);
  text-wrap: pretty;

  strong {
    font-size: 17px;
    line-height: 1.3;
    font-weight: 650;
    color: var(--m-label);
    overflow-wrap: anywhere;
  }
`;

interface WhySheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  why: HasykWhy;
}

export function WhySheet({ open, onOpenChange, title, why }: WhySheetProps) {
  const categories = useCategories();
  const { data: accounts = [] } = useQuery({ queryKey: ["accounts"], queryFn: getAccountsApi });
  const operations = why.operations ?? [];
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Звідки це?"
      hideCancel
      footer={
        <PrimaryButton type="button" onClick={() => onOpenChange(false)}>
          Зрозуміло
        </PrimaryButton>
      }
    >
      <Words>
        <strong>{title}</strong>
        <span>{why.text}</span>
      </Words>
      <Group>
        {why.facts.filter(([, value]) => value).map(([label, value]) => (
          <Row key={label} title={label} trailing={<Amount>{value}</Amount>} />
        ))}
      </Group>
      {operations.length > 0 && (
        // Операція відкривається на своєму місці: панель поверх неї зайва.
        <div onClick={(e) => (e.target as HTMLElement).closest("a") && onOpenChange(false)}>
          <Section title="Операції">
            <Group>
              {operations.map((t) => (
                <TxRow key={t.id} transaction={t} categories={categories} accounts={accounts} showDay />
              ))}
            </Group>
          </Section>
        </div>
      )}
    </Sheet>
  );
}
