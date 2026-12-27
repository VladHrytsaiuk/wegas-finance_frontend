import type { ReactNode } from "react";
import styled from "styled-components";

import { desk } from "../../../desktop/pane";
import { Footnote } from "../../../mobile/ui/Field";

// Покрокова інструкція: що натиснути за межами застосунку.

const Card = styled.section`
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  border-radius: var(--m-radius-group);
  background: var(--m-surface);
`;

const Title = styled.h2`
  margin: 0;
  font-size: 17px;
  line-height: 1.3;
  font-weight: 650;
  letter-spacing: -0.01em;
  text-wrap: balance;

  ${desk} {
    font-size: 16px;
  }
`;

const List = styled.ol`
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0;
  padding: 0 0 0 1.4em;
  font-size: 15px;
  line-height: 1.45;
  text-wrap: pretty;

  li::marker {
    font-weight: 600;
    color: var(--m-accent);
  }

  ${desk} {
    font-size: 14px;
  }
`;

export function Steps({ title, steps, note, children }: { title?: string; steps: ReactNode[]; note?: ReactNode; children?: ReactNode }) {
  return (
    <Card>
      {title && <Title>{title}</Title>}
      <List>
        {steps.map((step, i) => (
          <li key={i}>{step}</li>
        ))}
      </List>
      {children}
      {note && <Footnote style={{ margin: 0 }}>{note}</Footnote>}
    </Card>
  );
}
