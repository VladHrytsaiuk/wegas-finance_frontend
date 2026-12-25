import styled from "styled-components";

import { desk } from "../../desktop/pane";

/**
 * Рядок списку й окрема дія праворуч від нього: кнопку не можна класти в
 * кнопку, тож вони стоять поруч і діляться однією лінією.
 */
export const RowLine = styled.div`
  position: relative;
  display: flex;
  align-items: center;

  & > :first-child {
    flex: 1;
    min-width: 0;
  }

  /* Дія стоїть рівно під правим краєм вмісту екрана. */
  & > button:last-child:not(:first-child) {
    flex-shrink: 0;
    margin: 0 calc(var(--row-x) - 9px) 0 calc(-1 * var(--row-x) + 4px);
  }

  & + &::before {
    content: "";
    position: absolute;
    top: 0;
    right: 0;
    left: calc(var(--row-x) + 48px);
    height: 1px;
    background: var(--m-separator);
  }

  ${desk} {
    & + &::before {
      right: var(--row-x);
    }
  }
`;
