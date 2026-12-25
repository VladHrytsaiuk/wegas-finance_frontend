import styled from "styled-components";

import { desk } from "../../desktop/pane";
import { useRoving } from "./keyboard";

// Сегментований перемикач: обраний варіант — світла плашка.

export const Track = styled.div<{ $count: number }>`
  display: grid;
  grid-template-columns: repeat(${(p) => p.$count}, minmax(0, auto));
  gap: 2px;
  padding: 3px;
  border-radius: 12px;
  background: var(--m-fill);

  ${desk} {
    [data-pane]:not([data-pane="list"]) :not([data-toolbar]) > & {
      width: 100%;
      max-width: 420px;
      box-sizing: border-box;
    }
  }
`;

export const Segment = styled.button<{ $active: boolean }>`
  position: relative;
  height: 38px;
  padding: 0 6px;
  border: none;
  border-radius: 9px;
  font: inherit;
  font-size: 15px;
  font-weight: ${(p) => (p.$active ? 600 : 500)};
  letter-spacing: -0.01em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  cursor: pointer;
  color: ${(p) => (p.$active ? "var(--m-label)" : "var(--m-label-2)")};
  background: ${(p) => (p.$active ? "var(--m-segment-active)" : "transparent")};
  box-shadow: ${(p) => (p.$active ? "0 1px 2px rgba(12, 20, 16, 0.12)" : "none")};

  ${desk} {
    height: 30px;
    padding: 0 14px;
    font-size: 14px;

    [data-pane="list"] & {
      padding: 0 6px;
    }

    &:hover {
      color: var(--m-label);
    }
  }
`;

interface SegmentedProps<T extends string> {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}

export function Segmented<T extends string>({ options, value, onChange, label }: SegmentedProps<T>) {
  const roving = useRoving<HTMLDivElement>(true);
  return (
    <Track {...roving} $count={options.length} role="group" aria-label={label}>
      {options.map((option) => (
        <Segment
          key={option.value}
          type="button"
          $active={option.value === value}
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </Segment>
      ))}
    </Track>
  );
}
