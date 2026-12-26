import { Suspense, useEffect } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import styled from "styled-components";

import { SkeletonScreen } from "../mobile/ui/Skeleton";
import { DETAIL_WIDTH, FRAME_GAP, FRAME_MAX, panelSurface } from "./frame";
import { Transaction } from "./lazyScreens";
import { closeTransaction } from "./openTransaction";
import { PaneContext, type Pane } from "./pane";


// Операція праворуч поверх екрана: список під нею лишається живим, тож можна
// клацати рядки один за одним. Esc закриває.

const Aside = styled.aside`
  --m-gutter: 24px;
  position: fixed;
  top: ${FRAME_GAP}px;
  right: calc(${FRAME_GAP}px + max(0px, (100vw - var(--menu-w, 0px) - ${FRAME_MAX}px) / 2));
  bottom: ${FRAME_GAP}px;
  z-index: 60;
  width: ${DETAIL_WIDTH};
  overflow-y: auto;
  overscroll-behavior: contain;
  ${panelSurface}
  box-shadow: 0 8px 32px rgba(12, 20, 16, 0.1);

  @media (prefers-reduced-motion: no-preference) {
    animation: panel-in 160ms ease-out;
  }

  @keyframes panel-in {
    from {
      opacity: 0;
      transform: translateX(24px);
    }
  }
`;

const PANEL: Pane = { kind: "panel" };

export function TransactionPanel() {
  const { transactionId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Діалог чи фото поверх панелі закривають себе самі.
      if (e.key !== "Escape" || e.defaultPrevented || document.querySelector('[role="dialog"]')) return;
      closeTransaction(navigate, location);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate, location]);

  return (
    <Aside aria-label="Операція">
      <PaneContext.Provider value={PANEL}>
        <Suspense fallback={<SkeletonScreen kind="detail" />}>
          <Transaction key={transactionId} />
        </Suspense>
      </PaneContext.Provider>
    </Aside>
  );
}
