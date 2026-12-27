import styled from "styled-components";
import { HiOutlineSquare2Stack } from "react-icons/hi2";

import { desk } from "../../../desktop/pane";
import { copyText } from "../../../utils/copyText";

// Те, що треба перенести в іншу програму: видно цілком і копіюється дотиком.

const Box = styled.button.attrs({ type: "button" })`
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 56px;
  padding: 10px 14px;
  box-sizing: border-box;
  border: none;
  border-radius: 12px;
  background: var(--m-surface-2);
  color: var(--m-label);
  font: inherit;
  text-align: left;
  cursor: pointer;

  &:active {
    opacity: 0.8;
  }

  &:focus-visible {
    outline: 2px solid var(--m-accent);
    outline-offset: 2px;
  }

  ${desk} {
    &:hover {
      filter: brightness(0.97);
    }
  }

  svg {
    flex-shrink: 0;
    color: var(--m-accent);
  }
`;

const Text = styled.span`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
`;

const Label = styled.span`
  font-size: 13px;
  color: var(--m-label-2);
`;

const Value = styled.span`
  font-size: 15px;
  line-height: 1.35;
  overflow-wrap: anywhere;
`;

export function KeyBox({ label, value, copied }: { label: string; value: string; copied: string }) {
  return (
    <Box onClick={() => void copyText(value, copied)} aria-label={`Скопіювати: ${label}`} translate="no">
      <Text>
        <Label>{label}</Label>
        <Value>{value}</Value>
      </Text>
      <HiOutlineSquare2Stack size={20} aria-hidden="true" />
    </Box>
  );
}
