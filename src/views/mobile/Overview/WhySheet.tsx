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
  name?: string;
  /** Що з цим зробити; без дії — «Зрозуміло». */
  action?: { label: string; onClick: () => void };
  onHide?: () => void;
}

export function WhySheet({ open, onOpenChange, title, why, name = "Звідки це?", action, onHide }: WhySheetProps) {
  const categories = useCategories();
  const { data: accounts = [] } = useQuery({ queryKey: ["accounts"], queryFn: getAccountsApi });
  const operations = why.operations ?? [];
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={name}
      hideCancel={!action}
      cancelLabel="Закрити"
      footer={
        <PrimaryButton type="button" onClick={action?.onClick ?? (() => onOpenChange(false))}>
          {action?.label ?? "Зрозуміло"}
        </PrimaryButton>
      }
    >
      <Words>
        <strong>{title}</strong>
        <span>{why.text}</span>
      </Words>
      {why.facts.length > 0 && (
        <Group>
          {why.facts.filter(([, value]) => value).map(([label, value]) => (
            <Row key={label} title={label} trailing={<Amount>{value}</Amount>} />
          ))}
        </Group>
      )}
      {!!why.lines?.items.length && (
        <Section title={why.lines.title}>
          <Group>
            {why.lines.items.map((l, i) => (
              <Row key={i} title={l.title} subtitle={l.subtitle} wrapSubtitle trailing={<Amount>{l.value}</Amount>} />
            ))}
          </Group>
        </Section>
      )}
      {why.notes?.filter((n) => n.text).map((n) => (
        <Words key={n.title}>
          <strong>{n.title}</strong>
          <span>{n.text}</span>
        </Words>
      ))}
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
      {onHide && (
        <Group>
          <Row onClick={onHide} title="Сховати пораду" />
        </Group>
      )}
    </Sheet>
  );
}
