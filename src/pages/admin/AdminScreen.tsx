import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { HiChevronLeft, HiChevronRight } from "react-icons/hi2";
import styled from "styled-components";

import { Block, Column } from "../../desktop/Board";
import { FRAME_GAP } from "../../desktop/frame";
import { QuietButton } from "../../desktop/QuietButton";
import { useIsMobile } from "../../hooks/useIsMobile";
import { ActivityIndicator } from "../../mobile/ui/Loader";
import { NavBar } from "../../mobile/ui/NavBar";
import { Body, Page } from "../../mobile/ui/Page";
import { ADMIN_PAGE } from "../../hooks/Admin/useAdminUsers";

// Спільне для сторінок адмін-панелі: каркас, поділ на список і вибране, стани.

/**
 * Список ліворуч, вибране праворуч; у вузькому вікні одне під одним. Кожна
 * панель прокручується сама: вибране видно, хоч би де в списку на нього натиснули.
 */
export const ListAndDetail = styled.div<{ $wideList?: boolean }>`
  display: grid;
  grid-template-columns: ${(p) => (p.$wideList ? "minmax(0, 3fr) minmax(0, 2fr)" : "minmax(300px, 3fr) minmax(0, 7fr)")};
  gap: ${FRAME_GAP}px;
  align-items: start;

  @container board (min-width: 721px) {
    & > * {
      max-height: calc(100dvh - ${2 * FRAME_GAP}px);
      overflow-y: auto;
      overscroll-behavior: contain;
    }

    & > * > * {
      flex-shrink: 0;
    }
  }

  @container board (max-width: 720px) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

/** Дії поруч із заголовком. */
export const HeadActions = styled.div`
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 4px;
`;

interface AdminScreenProps {
  /** Куди веде «Назад» на телефоні; на ПК його немає. */
  back?: { label: string; onBack: () => void };
  children: ReactNode;
}

/** На телефоні — звичайний вкладений екран, на ПК сторінка сама розкладає блоки. */
export function AdminScreen({ back, children }: AdminScreenProps) {
  const isMobile = useIsMobile();
  const navigate = useNavigate();
  if (!isMobile) {
    return (
      <Page>
        <Column>{children}</Column>
      </Page>
    );
  }
  return (
    <Page>
      <NavBar backLabel={back?.label ?? "Стан системи"} onBack={back?.onBack ?? (() => navigate("/admin"))} />
      <Body>{children}</Body>
    </Page>
  );
}

/** Блок на панелі; на телефоні вміст лежить просто на екрані. */
export function Panel({ children }: { children: ReactNode }) {
  return useIsMobile() ? <>{children}</> : <Block>{children}</Block>;
}

const State = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  padding: 4px 0;
  font-size: 15px;
  line-height: 1.5;
  color: var(--m-label-2);

  p {
    margin: 0;
  }

  button {
    margin-left: -12px;
  }
`;

export const Loading = () => (
  <State>
    <ActivityIndicator size={22} />
  </State>
);

export function LoadProblem({ onRetry }: { onRetry: () => void }) {
  return (
    <Panel>
      <State role="alert">
        <p>Не вдалося завантажити. Перевірте зʼєднання із сервером.</p>
        <QuietButton onClick={() => onRetry()}>Спробувати ще раз</QuietButton>
      </State>
    </Panel>
  );
}

const PagerRow = styled.nav`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 14px;
  color: var(--m-label-2);
  font-variant-numeric: tabular-nums;

  button:disabled {
    color: var(--m-label-3);
    cursor: default;
  }
`;

interface PagerProps {
  page: number;
  total: number;
  onPage: (page: number) => void;
}

export function Pager({ page, total, onPage }: PagerProps) {
  if (total <= ADMIN_PAGE) return null;
  const from = page * ADMIN_PAGE + 1;
  const to = Math.min(total, from + ADMIN_PAGE - 1);
  return (
    <PagerRow aria-label="Сторінки">
      <span>
        {from}–{to} з {total}
      </span>
      <span>
        <QuietButton disabled={page === 0} onClick={() => onPage(page - 1)}>
          <HiChevronLeft size={16} aria-hidden="true" />
          Назад
        </QuietButton>
        <QuietButton disabled={to >= total} onClick={() => onPage(page + 1)}>
          Далі
          <HiChevronRight size={16} aria-hidden="true" />
        </QuietButton>
      </span>
    </PagerRow>
  );
}
