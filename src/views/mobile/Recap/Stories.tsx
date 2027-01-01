import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { HiXMark } from "react-icons/hi2";
import styled from "styled-components";

// Історії: екрани, які гортають пальцем, дотиком до краю або стрілками. Гортання
// рідне (scroll-snap), тож іде за пальцем і відпускається, як усюди в телефоні.

const Screen = styled.section.attrs<{ "data-m-screen"?: string }>({ "data-m-screen": "" })`
  position: fixed;
  inset: 0;
  z-index: 950;
  display: flex;
  flex-direction: column;
  background: var(--m-bg);
  color: var(--m-label);
  font-family: var(--m-font);
  -webkit-font-smoothing: antialiased;
`;

const Top = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  padding: calc(env(safe-area-inset-top) + 4px) 8px 0 var(--m-gutter);
`;

const Marks = styled.div`
  flex: 1;
  display: flex;
  gap: 4px;

  span {
    flex: 1;
    height: 4px;
    border-radius: 2px;
    background: var(--m-surface-2);
    transition: background 0.2s;
  }

  [data-done] {
    background: var(--m-accent);
  }
`;

const Close = styled.button.attrs({ type: "button" })`
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: none;
  background: none;
  color: var(--m-label-2);
  cursor: pointer;
`;

const Track = styled.div`
  flex: 1;
  min-height: 0;
  display: flex;
  overflow-x: auto;
  overflow-y: hidden;
  overscroll-behavior: contain;
  scroll-snap-type: x mandatory;
  scrollbar-width: none;
  outline: none;

  &::-webkit-scrollbar {
    display: none;
  }
`;

const Frame = styled.div`
  flex: 0 0 100%;
  min-width: 0;
  box-sizing: border-box;
  overflow-x: hidden;
  overflow-y: auto;
  scroll-snap-align: start;
  scroll-snap-stop: always;
`;

const Content = styled.div<{ $center?: boolean }>`
  min-height: 100%;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: ${(p) => (p.$center ? "center" : "stretch")};
  text-align: ${(p) => (p.$center ? "center" : "left")};
  gap: 16px;
  padding: 24px var(--m-gutter) calc(env(safe-area-inset-bottom) + 32px);

  & > p {
    margin: 0;
    font-size: 17px;
    line-height: 1.4;
    color: var(--m-label-2);
    text-wrap: balance;
  }

  & > strong {
    font-size: clamp(36px, 12.4vw, 52px);
    line-height: 1.05;
    font-weight: 650;
    letter-spacing: -0.035em;
    overflow-wrap: anywhere;
  }

  strong small {
    font-size: 0.56em;
    color: var(--m-label-2);
  }

  & > [data-hasyk] {
    align-self: center;
  }
`;

const Title = styled.h2<{ $big?: boolean }>`
  margin: 0;
  font-size: ${(p) => (p.$big ? 38 : 28)}px;
  line-height: 1.15;
  font-weight: 750;
  letter-spacing: -0.025em;
  text-wrap: balance;
`;

export const SlideTitle = ({ big, children }: { big?: boolean; children: ReactNode }) => <Title $big={big}>{children}</Title>;

export const Slide = ({ center, children }: { center?: boolean; children: ReactNode }) => <Content $center={center}>{children}</Content>;

/** Лівий край гортає назад, решта — далі. */
const BACK_SHARE = 0.3;

export function Stories({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode[] }) {
  const track = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const count = children.length;

  const go = (to: number) => {
    const box = track.current;
    if (!box || to < 0 || to >= count) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    box.scrollTo({ left: to * box.clientWidth, behavior: calm ? "instant" : "smooth" });
  };

  useEffect(() => track.current?.focus({ preventScroll: true }), []);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") onClose();
    else if (e.key === "ArrowRight") go(at + 1);
    else if (e.key === "ArrowLeft") go(at - 1);
    else return;
    e.preventDefault();
  };
  const onClick = (e: MouseEvent) => {
    if ((e.target as HTMLElement).closest("a, button, [role=radio], [role=tab]")) return;
    go(at + (e.clientX < window.innerWidth * BACK_SHARE ? -1 : 1));
  };

  return (
    <Screen aria-label={label} onKeyDown={onKeyDown}>
      <Top>
        <Marks role="img" aria-label={`Екран ${at + 1} з ${count}`}>
          {children.map((_, i) => (
            <span key={i} data-done={i <= at || undefined} />
          ))}
        </Marks>
        <Close aria-label="Закрити" onClick={onClose}>
          <HiXMark size={24} aria-hidden="true" />
        </Close>
      </Top>
      <Track ref={track} tabIndex={-1} onClick={onClick} onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / (e.currentTarget.clientWidth || 1)))}>
        {children.map((slide, i) => (
          <Frame key={i} inert={i !== at}>
            {slide}
          </Frame>
        ))}
      </Track>
    </Screen>
  );
}
