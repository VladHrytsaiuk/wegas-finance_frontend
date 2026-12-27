import { useState } from "react";
import { Link } from "react-router-dom";
import { HiXMark } from "react-icons/hi2";
import styled from "styled-components";

import { desk } from "../../../desktop/pane";
import { Hasyk } from "../../../mobile/ui/Hasyk";
import type { HasykTip } from "./hasykTip";
import { WhySheet } from "./WhySheet";

// Порада Гасика на фірмовому зеленому: одна фраза, одна дія. Закрити можна
// хрестиком, тоді ця порада більше не повертається.

const Box = styled.section`
  position: relative;
  display: flex;
  align-items: flex-end;
  gap: 4px;
  min-height: 132px;
  padding: 0 10px 0 16px;
  border-radius: var(--m-radius-card);
  background: var(--m-brand);
  color: var(--m-on-brand);
  overflow: hidden;

  /* Гасик стоїть на нижньому краї, угорі лишається місце хрестику. */
  [data-hasyk] {
    align-self: flex-end;
    margin: 10px 0 -2px;
    translate: none !important;
  }

  [data-hasyk="tsil"] {
    margin: -4px -12px -2px -20px;
  }

  ${desk} {
    padding: 0 56px 0 24px;
    border-radius: 16px;
  }
`;

const Words = styled.div`
  flex: 1;
  align-self: center;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  padding: 16px 0;

  h2 {
    margin: 0;
    padding-right: 8px;
    font-size: 17px;
    line-height: 1.3;
    font-weight: 700;
    letter-spacing: -0.01em;
    text-wrap: pretty;
    overflow-wrap: anywhere;
  }

  p {
    margin: 0;
    font-size: 15px;
    line-height: 1.4;
    color: var(--m-on-brand-2);
    text-wrap: pretty;
  }

  ${desk} {
    h2 {
      font-size: 19px;
    }
  }
`;

const Action = styled(Link)`
  position: relative;
  display: inline-flex;
  align-items: center;
  min-height: 36px;
  margin-top: 8px;
  padding: 0 16px;
  border-radius: 18px;
  background: var(--m-brand-button);
  color: var(--m-on-brand-button);
  font-size: 15px;
  font-weight: 600;
  text-decoration: none;

  /* Влучити пальцем легше, ніж видно. */
  &::after {
    content: "";
    position: absolute;
    inset: -5px 0;
  }

  &:active {
    opacity: 0.85;
  }

  &:focus-visible {
    outline-color: var(--m-on-brand) !important;
  }
`;

const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 14px;
`;

const Why = styled.button`
  min-height: 44px;
  margin-top: 8px;
  padding: 0;
  border: none;
  background: none;
  color: var(--m-on-brand-2);
  font: inherit;
  font-size: 15px;
  text-decoration: underline;
  text-decoration-thickness: 1px;
  text-underline-offset: 3px;
  cursor: pointer;

  &:hover {
    color: var(--m-on-brand);
  }

  &:focus-visible {
    outline-color: var(--m-on-brand) !important;
  }
`;

const Close = styled.button`
  position: absolute;
  top: 0;
  right: 0;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border: none;
  background: none;
  color: var(--m-on-brand-2);
  cursor: pointer;

  &:hover {
    color: var(--m-on-brand);
  }

  &:focus-visible {
    outline-color: var(--m-on-brand) !important;
    outline-offset: -6px !important;
  }
`;

export function HasykCard({ tip, onHide }: { tip: HasykTip; onHide: () => void }) {
  const [asking, setAsking] = useState(false);
  return (
    <Box aria-label="Порада Гасика">
      <Words>
        <h2>{tip.title}</h2>
        {tip.text && <p>{tip.text}</p>}
        <Actions>
          <Action to={tip.to} state={tip.state}>
            {tip.action}
          </Action>
          {tip.why && (
            <Why type="button" aria-haspopup="dialog" onClick={() => setAsking(true)}>
              Звідки це?
            </Why>
          )}
        </Actions>
      </Words>
      {/* У свята навколо Гасика конфеті: щоб він сам не був дрібним, малюнок більший. */}
      <Hasyk pose={tip.pose} width={tip.pose === "tsil" ? 164 : 132} plays={2} />
      <Close type="button" aria-label="Сховати пораду" onClick={onHide}>
        <HiXMark size={18} aria-hidden="true" />
      </Close>
      {tip.why && <WhySheet open={asking} onOpenChange={setAsking} title={tip.title} why={tip.why} />}
    </Box>
  );
}
