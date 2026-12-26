import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import styled from "styled-components";
import toast from "react-hot-toast";

import { Hasyk, type HasykPose } from "../../../mobile/ui/Hasyk";
import { TextAction } from "../../../mobile/ui/Field";
import { PrimaryButton } from "../../../mobile/ui/Sheet";
import { desk } from "../../../desktop/pane";

// Привітання на весь екран: кілька карток, що гортаються пальцем, із Гасиком.
// Поруч немає жодної суми, тому він рухається весь час.

export interface Slide {
  pose: HasykPose;
  title: string;
  text: string;
}

const Page = styled.div`
  position: fixed;
  inset: 0;
  z-index: 900;
  display: flex;
  flex-direction: column;
  padding: env(safe-area-inset-top) 0 calc(env(safe-area-inset-bottom) + 16px);
  background: var(--m-bg);
  color: var(--m-label);
  font-family: var(--m-font);
  -webkit-font-smoothing: antialiased;
  text-align: center;
`;

const Top = styled.div`
  display: flex;
  justify-content: flex-end;
  min-height: 52px;
  padding: 4px 16px 0;
`;

const Track = styled.div`
  flex: 1;
  min-height: 0;
  display: flex;
  overflow-x: auto;
  overflow-y: hidden;
  scroll-snap-type: x mandatory;
  overscroll-behavior: contain;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
`;

const Card = styled.section`
  flex: 0 0 100%;
  scroll-snap-align: center;
  scroll-snap-stop: always;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  /* safe: на низькому екрані верх не обрізається, а картка гортається. */
  justify-content: safe center;
  gap: 12px;
  padding: 0 28px;
  overflow-y: auto;

  h2 {
    margin: 8px 0 0;
    font-size: 26px;
    line-height: 32px;
    font-weight: 800;
    letter-spacing: -0.02em;
    text-wrap: balance;
  }

  p {
    margin: 0;
    max-width: 340px;
    font-size: 17px;
    line-height: 1.45;
    color: var(--m-label-2);
    text-wrap: pretty;
  }
`;

const Foot = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  padding: 16px 24px 0;

  > button {
    max-width: 360px;
  }

  ${desk} {
    padding-bottom: 32px;
  }
`;

const Dots = styled.div`
  display: flex;
  gap: 8px;
`;

const Dot = styled.span<{ $on: boolean }>`
  width: ${(p) => (p.$on ? 20 : 8)}px;
  height: 8px;
  border-radius: 4px;
  background: ${(p) => (p.$on ? "var(--m-accent)" : "var(--m-surface-2)")};
  transition: width 0.2s ease;
`;

export function Slides({ label, slides, finish, onClose }: { label: string; slides: Slide[]; finish: string; onClose: () => void }) {
  const [index, setIndex] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const last = index >= slides.length - 1;

  // Застосунок під привітанням не натискається й не читається.
  useEffect(() => {
    const root = document.getElementById("root");
    root?.setAttribute("inert", "");
    // «Вітаю, …» після входу накривало б «Пропустити», а вітає тут уже Гасик.
    toast.remove();
    next.current?.focus({ preventScroll: true });
    return () => root?.removeAttribute("inert");
  }, []);

  const forward = () => {
    if (last) return onClose();
    const el = track.current;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el?.scrollTo({ left: (index + 1) * el.clientWidth, behavior: calm ? "auto" : "smooth" });
  };

  return createPortal(
    <Page role="dialog" aria-modal="true" aria-label={label} onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <Top>
        {!last && (
          <TextAction type="button" onClick={onClose}>
            Пропустити
          </TextAction>
        )}
      </Top>
      <Track ref={track} onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}>
        {slides.map((slide, i) => (
          <Card key={slide.title} aria-hidden={i !== index}>
            <Hasyk pose={slide.pose} width={slide.pose === "rodyna" ? 340 : 220} />
            <h2>{slide.title}</h2>
            <p>{slide.text}</p>
          </Card>
        ))}
      </Track>
      <Foot>
        <Dots aria-hidden="true">
          {slides.map((slide, i) => (
            <Dot key={slide.title} $on={i === index} />
          ))}
        </Dots>
        <PrimaryButton ref={next} type="button" onClick={forward}>
          {last ? finish : "Далі"}
        </PrimaryButton>
      </Foot>
    </Page>,
    document.body,
  );
}
