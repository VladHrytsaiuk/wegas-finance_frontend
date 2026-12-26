import styled from "styled-components";

import { DETAIL_WIDTH, FRAME_GAP, panelSurface } from "./frame";

/**
 * Дві колонки блоків: головне зліва, решта справа. Коли тісно — одна. Ширину міряємо
 * по Scroller: відкрита операція її не змінює, тож після закриття все стає як було.
 * data-steady: поруч з операцією колонки не рухаються, вона стає на місце правої.
 */
export const Columns = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
  gap: ${FRAME_GAP}px;
  align-items: start;

  @container board (max-width: 892px) {
    grid-template-columns: minmax(0, 1fr);
  }

  @container board (max-width: 1372px) {
    [data-panel] &:not([data-steady]) {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  @container board (max-width: 999.98px) {
    [data-panel] &[data-steady] {
      grid-template-columns: minmax(0, 1fr);
    }
  }

  @container board (min-width: 1000px) and (max-width: 1372px) {
    [data-panel] &[data-steady] {
      /* Повертаємо місце, яке каркас віддає панелі. */
      margin-right: calc(-1 * (${DETAIL_WIDTH} + ${FRAME_GAP}px));
    }

    [data-panel] &[data-steady] > :nth-child(2) {
      visibility: hidden;
    }
  }
`;

export const Column = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${FRAME_GAP}px;
  min-width: 0;
`;

/** Блок на власній панелі. Порожній блок не лишає по собі порожньої рамки. */
export const Block = styled.div<{ $fill?: boolean }>`
  ${panelSurface}
  display: flex;
  flex-direction: column;
  gap: 24px;
  min-width: 0;
  padding: 20px 24px;
  /* Розділ, у якому ще нічого немає: панель на всю висоту, як і в розділах зі списком. */
  min-height: ${(p) => (p.$fill ? `calc(100dvh - ${2 * FRAME_GAP}px)` : "auto")};

  &:empty {
    display: none;
  }
`;
