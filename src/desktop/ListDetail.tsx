import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation, useNavigate } from "react-router-dom";
import styled from "styled-components";

import { useIsMobile } from "../hooks/useIsMobile";
import { SkeletonScreen } from "../mobile/ui/Skeleton";
import { FRAME_GAP, frame, panelSurface } from "./frame";
import { PaneContext, type Pane } from "./pane";

// Розділ на ПК: список зліва, вибране поруч. На телефоні — по одному екрану.
// Список не перемонтовується, коли відкривають інший запис, тож зберігає місце
// прокрутки й пошук.

export const Split = styled.div`
  ${frame}
  display: grid;
  grid-template-columns: minmax(320px, 3fr) minmax(0, 7fr);
  gap: ${FRAME_GAP}px;
  height: 100%;

  &[data-single] {
    grid-template-columns: minmax(0, 1fr);
  }

  @media (max-width: 1100px) {
    grid-template-columns: 300px minmax(0, 1fr);
  }
`;

export const PaneColumn = styled.div`
  ${panelSurface}
  --m-gutter: 24px;
  min-width: 0;
  height: 100%;
  overflow-y: auto;
  overscroll-behavior: contain;
  /* Вибране клавішею Tab не ховається під смугою з назвою (NavBar). */
  scroll-padding-top: 66px;

  &[data-pane="detail"] {
    --m-gutter: 32px;
  }

  @media (max-width: 1100px) {
    --m-gutter: 20px;

    &[data-pane="detail"] {
      --m-gutter: 24px;
    }
  }
`;

interface ListDetailProps {
  /** Адреса розділу, напр. «/goals». */
  base: string;
  list: ReactNode;
  /** Відкритий запис; null — нічого не вибрано. */
  detail: ReactNode | null;
  /** Екран глибше за деталі: з кнопкою «Назад». */
  deep?: boolean;
}

const KNOWN = "sections-filled";
const readKnown = (): Record<string, boolean> => {
  try {
    return JSON.parse(localStorage.getItem(KNOWN) ?? "{}") ?? {};
  } catch {
    return {};
  }
};
/** Чи були в розділі записи минулого разу: від цього залежить, скільки колонок чекає на відповідь. */
const remember = (base: string, filled: boolean) => {
  const known = readKnown();
  if (known[base] !== filled) localStorage.setItem(KNOWN, JSON.stringify({ ...known, [base]: filled }));
};

/** Рядки, що ведуть в окремий розділ, а не до запису: самі їх не відкриваємо. */
const INNER = /\/(analytics|books)$/;

/** Скільки чекаємо на перший рядок, перш ніж визнати список порожнім. */
const EMPTY_AFTER = 700;

export function ListDetail({ base, list, detail, deep }: ListDetailProps) {
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { pathname, search } = useLocation();
  const listRef = useRef<HTMLDivElement>(null);
  const detailRef = useRef<HTMLDivElement>(null);
  const lastOpened = useRef<string | null>(null);
  const [isEmpty, setIsEmpty] = useState(() => !readKnown()[base]);
  const onEmpty = useCallback((empty: boolean) => {
    if (empty) remember(base, false);
    setIsEmpty(empty);
  }, [base]);
  const hasDetail = detail !== null;

  // Нічого не вибрано — відкриваємо перший запис, щоб права частина не була порожня.
  useEffect(() => {
    const node = listRef.current;
    if (isMobile || hasDetail || !node) return;
    const openFirst = () => {
      const first = [...node.querySelectorAll<HTMLAnchorElement>("a[data-row]")]
        .map((a) => new URL(a.href).pathname)
        .find((path) => path.startsWith(`${base}/`) && !INNER.test(path));
      if (!first) return false;
      // Щойно закритий запис могли видалити: чекаємо, доки список оновиться.
      if (first === lastOpened.current && queryClient.isFetching() > 0) return false;
      setIsEmpty(false);
      remember(base, true);
      navigate({ pathname: first, search }, { replace: true });
      return true;
    };
    if (openFirst()) return;
    const observer = new MutationObserver(() => {
      if (openFirst()) stop();
    });
    observer.observe(node, { childList: true, subtree: true });
    const since = Date.now();
    const timer = window.setInterval(() => {
      if (openFirst()) return stop();
      // На повільному звʼязку список ще вантажиться: порожнім його вважаємо лише після відповіді.
      if (Date.now() - since > EMPTY_AFTER && queryClient.isFetching() === 0) {
        window.clearInterval(timer);
        setIsEmpty(true);
      }
    }, 120);
    function stop() {
      observer.disconnect();
      window.clearInterval(timer);
    }
    return stop;
  }, [base, hasDetail, isMobile, navigate, queryClient, search]);

  useEffect(() => {
    if (hasDetail) lastOpened.current = pathname;
  }, [hasDetail, pathname]);

  useEffect(() => {
    detailRef.current?.scrollTo(0, 0);
  }, [pathname]);

  const listPane = useMemo<Pane>(() => ({ kind: "list", base, onEmpty }), [base, onEmpty]);
  const detailPane = useMemo<Pane>(() => ({ kind: "detail", base, back: deep }), [base, deep]);

  if (isMobile) return <>{hasDetail ? detail : list}</>;

  return (
    <Split data-single={isEmpty && !hasDetail ? "" : undefined}>
      <PaneColumn ref={listRef} data-pane="list">
        <PaneContext.Provider value={listPane}>{list}</PaneContext.Provider>
      </PaneColumn>
      {(hasDetail || !isEmpty) && (
        <PaneColumn ref={detailRef} data-pane="detail" data-back={deep ? "" : undefined}>
          <PaneContext.Provider value={detailPane}>
            <Suspense fallback={<SkeletonScreen kind="detail" />}>{detail ?? <SkeletonScreen kind="detail" />}</Suspense>
          </PaneContext.Provider>
        </PaneColumn>
      )}
    </Split>
  );
}

export const Scroller = styled.div`
  container: board / inline-size;
  height: 100%;
  overflow-y: auto;
  overscroll-behavior: contain;
`;

/** Дошка: блоки лежать на власних панелях, тож сам екран тла й полів не має. */
export const BoardFrame = styled.div`
  ${frame}

  & > [data-m-screen],
  & > [data-m-screen] > div {
    min-height: 0;
    padding: 0;
    background: none;
  }
`;

const PAGE: Pane = { kind: "page" };

/** Екран із блоків (Огляд, Статистика). */
export function BoardPage({ children }: { children: ReactNode }) {
  const isMobile = useIsMobile();
  if (isMobile) return <>{children}</>;
  return (
    <Scroller data-pane="page">
      <BoardFrame data-frame="">
        <PaneContext.Provider value={PAGE}>{children}</PaneContext.Provider>
      </BoardFrame>
    </Scroller>
  );
}
