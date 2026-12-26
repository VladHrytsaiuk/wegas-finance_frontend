import styled from "styled-components";

import { MobileTokens } from "./tokens";
import { Hasyk, type HasykPose } from "./ui/Hasyk";
import { TextAction } from "./ui/Field";
import { PrimaryButton } from "./ui/Sheet";

// Повноекранне повідомлення: «Система в режимі обслуговування», «Сторінку не знайдено».

const Page = styled.div.attrs<{ "data-m-screen"?: string }>({
  "data-m-screen": "",
})`
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: calc(env(safe-area-inset-top) + 24px) 24px
    calc(env(safe-area-inset-bottom) + 24px);
  box-sizing: border-box;
  text-align: center;
  background: var(--m-bg);
  color: var(--m-label);
  font-family: var(--m-font);
  -webkit-font-smoothing: antialiased;

  h1 {
    margin: 4px 0 0;
    font-size: 24px;
    line-height: 30px;
    font-weight: 800;
    letter-spacing: -0.02em;
  }

  p {
    margin: 0;
    max-width: 320px;
    font-size: 16px;
    line-height: 1.45;
    color: var(--m-label-2);
  }
`;

const Action = styled.div`
  width: 100%;
  max-width: 320px;
  margin-top: 20px;
`;

const More = styled.div`
  display: flex;
  gap: 24px;
`;

interface StatusScreenProps {
  pose: HasykPose;
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  /** Тихіші дії під головною. */
  more?: { label: string; onAction: () => void }[];
}

export function StatusScreen({
  pose,
  title,
  message,
  actionLabel,
  onAction,
  more = [],
}: StatusScreenProps) {
  return (
    <Page role="alert">
      <MobileTokens />
      <Hasyk pose={pose} height={190} />
      <h1>{title}</h1>
      <p>{message}</p>
      {actionLabel && onAction && (
        <Action>
          <PrimaryButton type="button" onClick={onAction}>
            {actionLabel}
          </PrimaryButton>
        </Action>
      )}
      {more.length > 0 && (
        <More>
          {more.map((a) => (
            <TextAction key={a.label} type="button" onClick={a.onAction}>
              {a.label}
            </TextAction>
          ))}
        </More>
      )}
    </Page>
  );
}
