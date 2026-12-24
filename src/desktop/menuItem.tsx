import { NavLink } from "react-router-dom";
import styled from "styled-components";

// Рядок і заголовок групи в меню ПК: спільні для застосунку й адмін-панелі.

export const GroupTitle = styled.h2<{ $narrow: boolean }>`
  margin: ${(p) => (p.$narrow ? "10px 8px" : "16px 10px 4px")};
  font-size: 13px;
  font-weight: 500;
  color: var(--m-label-2);

  ${(p) => p.$narrow && "height: 1px; overflow: hidden; background: var(--m-separator); color: transparent;"}
`;

export const Item = styled(NavLink)`
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  height: 36px;
  padding: 0 10px;
  border-radius: 10px;
  color: var(--m-label);
  text-decoration: none;
  white-space: nowrap;

  svg {
    flex-shrink: 0;
    width: 19px;
    height: 19px;
    color: var(--m-label-2);
  }

  &:hover {
    background: var(--m-surface-2);
  }

  &.active {
    background: var(--m-accent-soft);
    color: var(--m-accent);
    font-weight: 600;
  }

  &.active svg {
    color: var(--m-accent);
  }
`;
