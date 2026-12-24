import { keyframes } from "styled-components";

// Поява й зникнення діалогу на ПК.
export const dialogIn = keyframes`
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: none; }
`;

export const dialogOut = keyframes`
  from { opacity: 1; }
  to { opacity: 0; }
`;
