import styled, { css, keyframes } from "styled-components";

import { desk } from "../../desktop/pane";
import { Group, Row } from "./Group";
import { Body, Page } from "./Page";

// Обриси екрана, поки він вантажиться: рядки й заголовки стоять там, де зʼявиться
// вміст, тож нічого не стрибає. Перший екран так само малює index.html.

const pulse = keyframes`
  from { opacity: 1; }
  to { opacity: 0.45; }
`;

const appear = keyframes`
  from { opacity: 0; }
  to { opacity: 1; }
`;

/** Одна смужка чи плитка: назва, сума, іконка. */
export const Bone = styled.span<{ $w: number | string; $h: number; $round?: number }>`
  display: block;
  flex-shrink: 0;
  max-width: 100%;
  width: ${(p) => (typeof p.$w === "number" ? `${p.$w}px` : p.$w)};
  height: ${(p) => p.$h}px;
  border-radius: ${(p) => p.$round ?? p.$h / 2}px;
  background: var(--m-fill);
  animation: ${pulse} 1.4s ease-in-out infinite alternate;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const Box = styled.div<{ $late: boolean }>`
  display: flex;
  flex-direction: column;
  gap: 28px;

  /* Відповідь прийшла одразу: обриси не встигають блимнути. */
  ${(p) =>
    p.$late &&
    css`
      animation: ${appear} 120ms 120ms ease-out backwards;
    `}

  ${desk} {
    gap: 24px;
  }

  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
`;

const Hero = styled.div`
  display: flex;
  flex-direction: column;
  gap: 18px;
`;

const HeroHead = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
`;

const WIDTHS = ["58%", "42%", "66%", "50%", "36%", "62%", "46%", "54%"];

/** Рядки списку. */
export function SkeletonRows({ count = 6 }: { count?: number }) {
  return (
    <Group aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <Row
          key={i}
          leading={<Bone $w={40} $h={40} $round={10} />}
          title={<Bone $w={WIDTHS[i % WIDTHS.length]} $h={14} />}
          subtitle={<Bone $w={WIDTHS[(i + 4) % WIDTHS.length]} $h={11} style={{ marginTop: 4, width: "28%" }} />}
          trailing={<Bone $w={64} $h={14} />}
        />
      ))}
    </Group>
  );
}

interface SkeletonProps {
  /** list — рядки під заголовком, який уже видно; detail — ще й назва із сумою. */
  kind?: "list" | "detail";
  /** Обриси вже були на екрані мить тому: показуємо без паузи. */
  now?: boolean;
}

export function Skeleton({ kind = "list", now = false }: SkeletonProps) {
  return (
    <Box data-loading="" $late={!now}>
      <span className="sr-only" role="status" aria-label="Завантаження">
        Завантаження…
      </span>
      {kind === "detail" && (
        <Hero aria-hidden="true">
          <HeroHead>
            <Bone $w={48} $h={48} $round={12} />
            <Bone $w={180} $h={20} />
          </HeroHead>
          <Bone $w={220} $h={36} $round={10} />
        </Hero>
      )}
      <SkeletonRows />
    </Box>
  );
}

const TitleBone = styled.div`
  display: flex;
  align-items: center;
  min-height: 44px;

  ${desk} {
    min-height: 30px;
  }
`;

/** Цілий екран, файл якого ще вантажиться. */
export function SkeletonScreen({ kind = "list" }: SkeletonProps) {
  return (
    <Page aria-busy="true" data-skeleton="">
      <Body style={{ paddingTop: "calc(env(safe-area-inset-top) + 20px)" }}>
        {kind === "list" && (
          <TitleBone aria-hidden="true">
            <Bone $w={150} $h={26} $round={8} />
          </TitleBone>
        )}
        <Skeleton kind={kind} now />
      </Body>
    </Page>
  );
}
