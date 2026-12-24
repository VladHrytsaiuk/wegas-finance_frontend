import styled from "styled-components";

import { MoneyText } from "../../../mobile/ui/Page";
import { percentLabel, type DonutSlice } from "./statistics";

// Кільце: з чого складається сума. Ті самі кольори — у списку поруч: рядок під
// курсором виділяє свій відрізок, а в центрі стають його назва, сума й частка.

const Box = styled.div`
  position: relative;
  width: min(100%, 232px);
  margin: 0 auto;

  svg {
    display: block;
    width: 100%;
    transform: rotate(-90deg);
  }

  circle {
    fill: none;
    stroke-width: 11;
    transition: opacity 120ms, stroke-width 120ms;
    cursor: pointer;
  }
`;

const Center = styled.div`
  position: absolute;
  inset: 21%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  text-align: center;
  pointer-events: none;

  span {
    max-width: 100%;
    font-size: 13px;
    line-height: 1.25;
    color: var(--m-label-2);
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
  }

  strong {
    font-size: 21px;
    line-height: 1.2;
    font-weight: 650;
    letter-spacing: -0.02em;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }

  small {
    font-size: 0.75em;
    color: var(--m-label-2);
  }
`;

const RADIUS = 44;
const LENGTH = 2 * Math.PI * RADIUS;
const GAP = 1.6;

interface ShareRingProps {
  slices: DonutSlice[];
  /** Що в центрі, поки нічого не виділено. */
  title: string;
  total: number;
  money: (minor: number) => string;
  active: string | null;
  onActive: (key: string | null) => void;
}

export function ShareRing({ slices, title, total, money, active, onActive }: ShareRingProps) {
  const chosen = slices.find((s) => s.key === active);
  const arcs = slices.map((slice, i) => ({
    slice,
    start: (slices.slice(0, i).reduce((sum, s) => sum + s.percent, 0) / 100) * LENGTH,
    length: (slice.percent / 100) * LENGTH,
  }));
  return (
    <Box
      role="img"
      aria-label={`${title}: ${money(total)}. ${slices.map((s) => `${s.name} ${percentLabel(s.percent)}`).join(", ")}`}
      onMouseLeave={() => onActive(null)}
    >
      <svg viewBox="0 0 100 100" aria-hidden="true">
        {arcs.map(({ slice, start, length }) => (
          <circle
            key={slice.key}
            cx="50"
            cy="50"
            r={RADIUS}
            stroke={slice.color}
            strokeDasharray={`${Math.max(length - (slices.length > 1 ? GAP : 0), 0.6)} ${LENGTH}`}
            strokeDashoffset={-start}
            opacity={!chosen || chosen.key === slice.key ? 1 : 0.28}
            onMouseEnter={() => onActive(slice.key)}
            onClick={() => onActive(slice.key)}
          />
        ))}
      </svg>
      <Center>
        <span>{chosen ? chosen.name : title}</span>
        <strong>
          <MoneyText value={money(chosen ? chosen.total : total)} />
        </strong>
        {chosen && <span>{percentLabel(chosen.percent)}</span>}
      </Center>
    </Box>
  );
}
