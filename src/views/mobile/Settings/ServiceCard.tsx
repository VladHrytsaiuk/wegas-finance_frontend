import type { ReactNode } from "react";
import styled from "styled-components";

import { desk } from "../../../desktop/pane";
import { ActionButton } from "../../../mobile/ui/Page";

// Один зовнішній сервіс — один блок: що це, чи підключено, і кнопки саме до нього.

export type ServiceTone = "on" | "off" | "warn";

const Card = styled.section`
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px;
  border-radius: var(--m-radius-group);
  background: var(--m-surface);
`;

const Head = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 44px;
`;

const HeadText = styled.div`
  flex: 1;
  min-width: 0;
`;

const Name = styled.h2`
  margin: 0;
  font-size: 17px;
  line-height: 1.3;
  font-weight: 650;
  letter-spacing: -0.01em;

  ${desk} {
    font-size: 16px;
  }
`;

const Status = styled.p<{ $tone: ServiceTone }>`
  margin: 1px 0 0;
  min-height: 1.35em;
  font-size: 14px;
  line-height: 1.35;
  color: ${(p) => (p.$tone === "on" ? "var(--m-accent)" : p.$tone === "warn" ? "var(--m-warn)" : "var(--m-label-2)")};
`;

const Text = styled.p<{ $warn?: boolean }>`
  margin: 0;
  font-size: 15px;
  line-height: 1.45;
  text-wrap: pretty;
  overflow-wrap: anywhere;
  color: ${(p) => (p.$warn ? "var(--m-warn)" : "var(--m-label-2)")};

  ${desk} {
    font-size: 14px;
  }
`;

const Buttons = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;

  & > button,
  & > a {
    flex: 1 1 auto;
    padding: 6px 16px;
    text-decoration: none;
  }

  /* На картці звичайна кнопка має бути помітною: її тло темніше за картку. */
  & > ${ActionButton}:not([data-primary]) {
    background: var(--m-surface-2);
  }

  ${desk} {
    & > button,
    & > a {
      flex: 0 0 auto;
    }
  }
`;

interface Props {
  tile: ReactNode;
  name: string;
  status: string;
  tone: ServiceTone;
  /** Меню «⋯» з рідкісними діями. */
  menu?: ReactNode;
  children: ReactNode;
}

export function ServiceCard({ tile, name, status, tone, menu, children }: Props) {
  return (
    <Card aria-label={name}>
      <Head>
        {tile}
        <HeadText>
          <Name>{name}</Name>
          <Status $tone={tone} role="status">
            {status}
          </Status>
        </HeadText>
        {menu}
      </Head>
      {children}
    </Card>
  );
}

ServiceCard.Text = Text;
ServiceCard.Buttons = Buttons;
