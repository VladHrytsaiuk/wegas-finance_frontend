import styled from "styled-components";

import { desk } from "../../../desktop/pane";

// Спільне для підсумків тижня, місяця й року.

export const Hero = styled.div`
  display: flex;
  align-items: flex-end;
  gap: 8px;
  padding: 0 12px 0 20px;
  border-radius: var(--m-radius-card);
  background: var(--m-brand);
  color: var(--m-on-brand);
  overflow: hidden;

  [data-hasyk] {
    margin: 12px 0 -2px;
    translate: none !important;
  }

  ${desk} {
    padding: 0 32px 0 24px;
    border-radius: 16px;
  }
`;

export const HeroWords = styled.div`
  flex: 1;
  align-self: center;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 20px 0;
  font-size: 15px;
  line-height: 1.4;
  color: var(--m-on-brand-2);

  strong {
    font-size: clamp(30px, 9.6vw, 40px);
    line-height: 1.1;
    font-weight: 650;
    letter-spacing: -0.03em;
    font-variant-numeric: normal;
    color: var(--m-on-brand);
    overflow-wrap: anywhere;
  }

  small {
    font-size: 0.6em;
  }

  ${desk} {
    strong {
      font-size: 38px;
    }
  }
`;

export const Share = styled.span`
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 4px;
`;
