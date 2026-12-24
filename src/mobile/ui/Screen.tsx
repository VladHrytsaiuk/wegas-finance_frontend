import type { ReactNode } from "react";
import styled from "styled-components";

import { desk } from "../../desktop/pane";

// Сторінка вкладки: відступ під статус-бар, заголовок і блоки з проміжком.
export const Screen = styled.div.attrs<{ "data-m-screen"?: string }>({ "data-m-screen": "" })`
  display: flex;
  flex-direction: column;
  gap: 28px;
  padding: calc(env(safe-area-inset-top) + 16px) var(--m-gutter) 40px;
  min-height: 100%;
  box-sizing: border-box;
  background: var(--m-bg);
  color: var(--m-label);
  font-family: var(--m-font);
  -webkit-font-smoothing: antialiased;

  ${desk} {
    gap: 24px;
    padding-top: 20px;
  }
`;

const TitleRow = styled.header`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 44px;
`;

const TitleText = styled.div`
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
`;

const Title = styled.h1`
  margin: 0;
  font-size: 30px;
  line-height: 36px;
  font-weight: 700;
  letter-spacing: -0.025em;
  overflow-wrap: anywhere;
  text-wrap: balance;

  ${desk} {
    font-size: 24px;
    line-height: 30px;
  }
`;

const Subtitle = styled.p`
  margin: 0;
  font-size: 15px;
  color: var(--m-label-2);
  font-variant-numeric: tabular-nums;

  &::first-letter {
    text-transform: uppercase;
  }

  ${desk} {
    font-size: 14px;
  }
`;

interface LargeTitleProps {
  title: string;
  subtitle?: string;
  trailing?: ReactNode;
}

export function LargeTitle({ title, subtitle, trailing }: LargeTitleProps) {
  return (
    <TitleRow>
      <TitleText>
        <Title>{title}</Title>
        {subtitle && <Subtitle>{subtitle}</Subtitle>}
      </TitleText>
      {trailing}
    </TitleRow>
  );
}
