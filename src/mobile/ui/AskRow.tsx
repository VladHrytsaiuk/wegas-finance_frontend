import type { ReactNode } from "react";
import styled from "styled-components";

import { Row } from "./Group";

const Answers = styled.span`
  display: flex;
  gap: 8px;
`;

const Answer = styled.button.attrs({ type: "button" })<{ $yes?: boolean }>`
  min-width: 52px;
  min-height: 44px;
  padding: 0 14px;
  border: none;
  border-radius: 10px;
  background: ${(p) => (p.$yes ? "var(--m-accent)" : "var(--m-fill)")};
  color: ${(p) => (p.$yes ? "var(--m-on-accent)" : "var(--m-label)")};
  font: inherit;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;

  &:disabled {
    opacity: 0.5;
  }
`;

interface AskRowProps {
  leading?: ReactNode;
  title: string;
  subtitle?: string;
  yes?: string;
  no?: string;
  disabled?: boolean;
  onYes: () => void;
  onNo: () => void;
}

/** Рядок із питанням: відповідь одним дотиком, без окремого вікна. */
export function AskRow({ leading, title, subtitle, yes = "Так", no = "Ні", disabled, onYes, onNo }: AskRowProps) {
  return (
    <Row
      leading={leading}
      title={title}
      subtitle={subtitle}
      wrapSubtitle
      trailing={
        <Answers>
          <Answer disabled={disabled} aria-label={`${no}: ${title}`} onClick={onNo}>
            {no}
          </Answer>
          <Answer $yes disabled={disabled} aria-label={`${yes}: ${title}`} onClick={onYes}>
            {yes}
          </Answer>
        </Answers>
      }
    />
  );
}
