import styled from "styled-components";

import { desk } from "../../../desktop/pane";
import { Chip } from "../../../mobile/ui/Chips";

// Спільні частини статистики: рядок фільтрів, підсумок, підписи графіків.

export const Controls = styled.div`
  display: contents;

  ${desk} {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
  }
`;

export const Filters = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: -16px;

  ${desk} {
    margin-top: 0;
    align-items: center;
  }
`;

export const FilterButton = styled(Chip)`
  max-width: 100%;
  min-width: 0;

  ${desk} {
    height: 36px;
  }

  span {
    overflow: hidden;
    text-overflow: ellipsis;
  }
`;

export const HeadActions = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

export const Figure = styled.div`
  display: flex;
  flex-direction: column;
  gap: 20px;
`;

export const Total = styled.p`
  margin: 0;
  font-size: 44px;
  line-height: 1.05;
  font-weight: 650;
  letter-spacing: -0.035em;
  overflow-wrap: anywhere;

  small {
    font-size: 0.56em;
    color: var(--m-label-2);
  }
`;

export const Breakdown = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
`;

export const Summary = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;

  p:not(:first-child) {
    margin: 0;
    font-size: 15px;
    line-height: 1.4;
    color: var(--m-label-2);
    font-variant-numeric: tabular-nums;
    text-wrap: pretty;
  }

  strong {
    font-weight: 600;
    color: var(--m-label);
  }
`;

export const ChartHead = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 20px;
`;

export const Legend = styled.p`
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  margin: 0;
  font-size: 13px;
  color: var(--m-label-2);
  font-variant-numeric: tabular-nums;

  span {
    display: inline-flex;
    align-items: center;
    gap: 7px;
  }

  i {
    width: 16px;
    border-top: 2px solid currentColor;
  }

  i[data-dashed] {
    border-top-style: dashed;
  }
`;

export const MoreLabel = styled.span`
  color: var(--m-accent);
`;

export const Dot = styled.i`
  && {
    width: 9px;
    height: 9px;
    border: none;
    border-radius: 3px;
  }
`;

export const TopRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
`;

export const Share = styled.span`
  display: flex;
  flex-direction: column;
  gap: 5px;
`;
