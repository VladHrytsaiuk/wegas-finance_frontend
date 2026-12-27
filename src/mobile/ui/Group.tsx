import type { ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import styled, { css } from "styled-components";
import { HiChevronRight } from "react-icons/hi2";

import { desk, usePane } from "../../desktop/pane";
import { openTransaction, useOpenTransaction } from "../../desktop/openTransaction";

// Список рядків. На телефоні це біла картка на тлі екрана, на ПК лежить просто на
// панелі. У картці Огляду (--in-card) друга рамка зайва, тож список розкривається
// до її країв.

const SectionWrap = styled.section`
  display: flex;
  flex-direction: column;
  gap: 8px;

  ${desk} {
    gap: 4px;
  }
`;

const SectionHead = styled.div`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
`;

const SectionTitle = styled.h2`
  margin: 0;
  min-width: 0;
  font-size: 17px;
  line-height: 1.3;
  font-weight: 650;
  letter-spacing: -0.01em;
  overflow-wrap: anywhere;

  ${desk} {
    font-size: 15px;
  }

  [data-vaul-drawer] & {
    font-size: 15px;
    font-weight: 500;
    letter-spacing: 0;
    color: var(--m-label-2);
  }
`;

const Period = styled.span`
  font-weight: 450;
  letter-spacing: 0;
  color: var(--m-label-2);
  white-space: nowrap;
`;

interface SectionProps {
  title?: string;
  /** За який час цифри блоку: «за грудень». */
  period?: string;
  caption?: string;
  action?: ReactNode;
  children: ReactNode;
}

export function Section({ title, period, caption, action, children }: SectionProps) {
  const heading = title ?? caption;
  return (
    <SectionWrap>
      {heading && (
        <SectionHead>
          <SectionTitle>
            {heading}
            {period && <Period> {period}</Period>}
          </SectionTitle>
          {action}
        </SectionHead>
      )}
      {children}
    </SectionWrap>
  );
}

export const SectionAction = styled(Link)`
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  min-width: 44px;
  min-height: 44px;
  margin: -12px 0;
  font-size: 15px;
  color: var(--m-accent);
  text-decoration: none;
`;

const filled = css`
  --row-x: 16px;
  --row-end: transparent;
  margin: 0;
  background: var(--m-surface);
  border-radius: var(--m-radius-group);
  overflow: hidden;
`;

export const Group = styled.div<{ $filled?: boolean }>`
  --row-x: 16px;
  margin: var(--group-margin, 0);
  background: var(--group-bg, var(--m-card));
  border-radius: var(--group-radius, 18px);
  overflow: hidden;

  /* Найвужчі телефони: місце потрібніше назвам. */
  @media (max-width: 359px) {
    --row-x: 12px;
  }

  /* На ПК рядок підсвічується під курсором, тож він має власні краї. */
  ${desk} {
    --row-x: 12px;
    --row-end: var(--m-bg);
    margin: 0 -12px;
    background: none;
    border-radius: 0;
    overflow: visible;
  }

  ${(p) => p.$filled && filled}

  [data-vaul-drawer] & {
    ${filled}
  }
`;

const RowText = styled.span`
  position: relative;
  flex: 1;
  align-self: stretch;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2px;

  &:has(+ [data-trailing] input) {
    flex: 0 1 auto;
    max-width: 65%;
  }

  /* Коротка назва поля не рветься посеред слова: місцем поступається вибране значення. */
  &:has(+ [data-trailing] [data-picked]) {
    flex: 1 0 auto;
  }
`;

const rowBase = css<{ $compact: boolean }>`
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: ${(p) => (p.$compact ? 52 : 62)}px;
  padding: 9px var(--row-x, 16px);
  box-sizing: border-box;
  overflow: hidden;
  /* clip, а не hidden: інакше фокус може прокрутити рядок убік і сховати назву. */
  overflow: clip;

  @media (max-width: 359px) {
    gap: 9px;
  }

  border: none;
  background: none;
  font: inherit;
  color: inherit;
  text-align: left;
  text-decoration: none;

  /* Роздільник сам стає під текст, хоч би якою була іконка. */
  [data-row] + & > ${RowText}::before {
    content: "";
    position: absolute;
    top: -9px;
    left: 0;
    width: 100vw;
    height: 1px;
    background: var(--m-separator);
  }

  /* Поле, яке зараз заповнюють. */
  &:has(input:focus-visible, textarea:focus-visible) {
    background: color-mix(in srgb, var(--m-accent) 9%, transparent);
  }

  ${desk} {
    min-height: ${(p) => (p.$compact ? 46 : 56)}px;
    padding-top: 7px;
    padding-bottom: 7px;

    [data-m-screen] &:is(a, button) {
      border-radius: 10px;
    }

    [data-row] + & > ${RowText}::before {
      top: -7px;
    }

    /* Лінія закінчується там, де й вміст, а не біля краю підсвітки. */
    [data-row] + &:not(:hover)::after {
      content: "";
      position: absolute;
      top: 0;
      right: 0;
      width: var(--row-x);
      height: 1px;
      background: var(--row-end, transparent);
    }

    /* Цей рядок візьме Enter із пошуку. */
    &[data-hit] {
      background: color-mix(in srgb, var(--m-accent) 9%, transparent);
    }

    /* Відкрите поруч. Лінії біля нього зайві. */
    &[aria-current="page"],
    &[aria-current="page"]:hover {
      background: var(--m-accent-soft);
    }

    &[aria-current="page"] > ${RowText}::before,
    &[aria-current="page"] + & > ${RowText}::before {
      background: transparent;
    }
  }
`;

const press = css`
  @media (hover: hover) {
    &:hover {
      background: color-mix(in srgb, var(--m-label) 4%, transparent);
    }
  }

  &:active {
    background: color-mix(in srgb, var(--m-label) 8%, transparent);
  }
`;

const RowDiv = styled.div<{ $compact: boolean }>`
  ${rowBase}
`;

const RowButton = styled.button<{ $compact: boolean }>`
  ${rowBase}
  ${press}
  cursor: pointer;
`;

const RowLink = styled(Link)<{ $compact: boolean }>`
  ${rowBase}
  ${press}
`;

const RowTitle = styled.span`
  font-size: 16px;
  line-height: 1.3;
  font-weight: 500;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  overflow-wrap: anywhere;

  &:has(input, textarea) {
    display: flex;
    overflow: visible;
  }

  ${desk} {
    font-size: 15px;
  }
`;

const RowSubtitle = styled.span<{ $wrap?: boolean }>`
  font-size: 14px;
  line-height: 1.35;
  color: var(--m-label-2);
  white-space: ${(p) => (p.$wrap ? "normal" : "nowrap")};
  overflow: hidden;
  text-overflow: ellipsis;

  ${desk} {
    font-size: 13px;
  }
`;

export const Amount = styled.span<{ $tone?: "income" | "default" | "muted" }>`
  font-size: 16px;
  font-weight: 550;
  white-space: nowrap;
  @media (max-width: 359px) {
    font-size: 15px;
  }

  color: ${(p) =>
    p.$tone === "income"
      ? "var(--m-accent)"
      : p.$tone === "muted"
        ? "var(--m-label-2)"
        : "var(--m-label)"};

  ${desk} {
    font-size: 15px;
  }
`;

/* Однаково широкі цифри потрібні лише сумам у стовпчику. У датах, відсотках і
   реченнях Onest робить із них дірки: «1 9 грудня». */
export const Meta = styled.span`
  font-variant-numeric: normal;
  font-size: 14px;
  line-height: 1.35;
  color: var(--m-label-2);

  ${desk} {
    font-size: 13px;
  }
`;

const RowTrailing = styled.span.attrs<{ "data-trailing"?: string }>({ "data-trailing": "" })`
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
  flex-shrink: 0;
  max-width: 62%;
  text-align: right;
  font-size: 16px;
  font-variant-numeric: tabular-nums;
  /* Однакові за шириною цифри Onest стоять зарідко. */
  letter-spacing: -0.02em;

  /* Поле вводу займає все місце після назви: і назва не переноситься,
     і влучити пальцем легше. */
  &:has(input) {
    flex: 1 1 0;
    min-width: 0;
    max-width: none;
  }

  &:has([data-picked]) {
    flex-shrink: 1;
    min-width: 0;
    overflow-wrap: anywhere;
  }

  /* Єдине значення праворуч — того самого розміру, що й назва рядка. */
  & > ${Meta}:only-child {
    font-size: 16px;
  }

  ${desk} {
    font-size: 15px;

    & > ${Meta}:only-child {
      font-size: 14px;
    }
  }
`;

const Chevron = styled(HiChevronRight)<{ $open?: boolean }>`
  transform: ${(p) => (p.$open ? "rotate(90deg)" : "none")};
  transition: transform 0.18s ease;

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }

  flex-shrink: 0;
  width: 16px;
  height: 16px;
  margin-right: -3px;
  color: var(--m-label-3);

  /* Деталі видно поруч: стрілка в колонці списку нічого не додає. */
  ${desk} {
    [data-pane="list"] & {
      display: none;
    }
  }
`;

const isTransaction = (to: string) => /^\/transactions\/[^/?]+$/.test(to);

// Посилання рядка. На ПК у колонці списку воно позначає відкриті поруч деталі й
// зберігає фільтри списку, а операція відкривається панеллю поверх екрана.
export function PaneLink({ to, $compact, children }: { to: string; $compact: boolean; children: ReactNode }) {
  const pane = usePane();
  const location = useLocation();
  const navigate = useNavigate();
  const opened = useOpenTransaction();

  if (pane.kind === "phone") {
    return (
      <RowLink data-row="" to={to} $compact={$compact}>
        {children}
      </RowLink>
    );
  }

  if (isTransaction(to)) {
    return (
      <RowLink
        data-row=""
        to={to}
        aria-current={opened && to === `/transactions/${opened}` ? "page" : undefined}
        $compact={$compact}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
          e.preventDefault();
          openTransaction(navigate, location, to);
        }}
      >
        {children}
      </RowLink>
    );
  }

  const inside = !!pane.base && to.startsWith(`${pane.base}/`);
  const current = inside && (location.pathname === to || location.pathname.startsWith(`${to}/`));
  return (
    <RowLink
      data-row=""
      to={inside && pane.kind === "list" ? { pathname: to, search: location.search } : to}
      aria-current={current && pane.kind === "list" ? "page" : undefined}
      $compact={$compact}
    >
      {children}
    </RowLink>
  );
}

/** Значок вкладеного рядка: відступ показує, що рядок належить верхньому. */
export const Indent = styled.span`
  display: flex;
  padding-left: 22px;
`;

interface RowProps {
  leading?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  trailing?: ReactNode;
  chevron?: boolean;
  to?: string;
  onClick?: () => void;
  disabled?: boolean;
  /** Вибраний рядок: його вміст видно поруч. */
  current?: boolean;
  /** Рядок розгортає те, що під ним: true — розгорнуто. */
  expanded?: boolean;
  /** Підпис у кілька рядків, коли в ньому важливі деталі. */
  wrapSubtitle?: boolean;
  /** Рядок із позначкою: дотик вмикає або знімає її. */
  checked?: boolean;
  /** Що зробить дотик, коли сама назва цього не каже. */
  label?: string;
}

export function Row({ leading, title, subtitle, trailing, chevron, to, onClick, disabled, current, expanded, wrapSubtitle, checked, label }: RowProps) {
  const compact = !subtitle;
  const content = (
    <>
      {leading}
      <RowText>
        <RowTitle>{title}</RowTitle>
        {subtitle && <RowSubtitle $wrap={wrapSubtitle}>{subtitle}</RowSubtitle>}
      </RowText>
      {trailing && <RowTrailing>{trailing}</RowTrailing>}
      {(chevron || expanded !== undefined) && <Chevron aria-hidden="true" $open={expanded} />}
    </>
  );

  if (to) {
    return (
      <PaneLink to={to} $compact={compact}>
        {content}
      </PaneLink>
    );
  }
  if (onClick) {
    return (
      <RowButton
        data-row=""
        type="button"
        tabIndex={0}
        onClick={(e) => {
          // Safari не ставить фокус на кнопку після кліку, і Tab починав би спочатку.
          if (window.innerWidth >= 768) e.currentTarget.focus({ preventScroll: true });
          onClick();
        }}
        role={checked === undefined ? undefined : "checkbox"}
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        aria-current={current ? "page" : undefined}
        aria-expanded={expanded}
        $compact={compact}
      >
        {content}
      </RowButton>
    );
  }
  return (
    <RowDiv data-row="" $compact={compact}>
      {content}
    </RowDiv>
  );
}
