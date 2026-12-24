import styled from "styled-components";

/** Другорядна дія на ПК: текст із піктограмою, тло лише під курсором (або $filled). */
export const QuietButton = styled.button.attrs({ type: "button" })<{ $filled?: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 36px;
  padding: 0 12px;
  border: none;
  border-radius: 11px;
  font: inherit;
  font-size: 14px;
  font-weight: 550;
  white-space: nowrap;
  color: ${(p) => (p.$filled ? "var(--m-label)" : "var(--m-accent)")};
  background: ${(p) => (p.$filled ? "var(--m-fill)" : "transparent")};
  cursor: pointer;

  &:hover {
    background: ${(p) => (p.$filled ? "var(--m-surface-2)" : "var(--m-surface)")};
  }
`;
