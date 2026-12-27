import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import { HiArrowLeft, HiXMark } from "react-icons/hi2";
import styled from "styled-components";
import toast from "react-hot-toast";

import { Hasyk } from "../../../mobile/ui/Hasyk";
import { findTarget, type TourStep } from "./tours";

// Екскурсія по самому застосунку: екран притемнений, підсвічено те, про що мова,
// а поруч Гасик каже одну-дві фрази. Тур сам переходить між розділами.

const GAP = 12;
const PAD = 6;

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

const Layer = styled.div`
  position: fixed;
  inset: 0;
  z-index: 1000;
  overflow: hidden;
  font-family: var(--m-font);
  -webkit-font-smoothing: antialiased;
`;

const Hole = styled.div<{ $on: boolean }>`
  position: absolute;
  border-radius: 14px;
  box-shadow: 0 0 0 200vmax rgba(0, 0, 0, 0.62);
  outline: ${(p) => (p.$on ? "2px solid var(--m-accent)" : "none")};
  pointer-events: none;
  transition: top 0.25s ease, left 0.25s ease, width 0.25s ease, height 0.25s ease;

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const Guide = styled.div`
  position: absolute;
  display: flex;
  align-items: flex-end;
  gap: 4px;
  width: min(430px, calc(100vw - 2 * ${GAP}px));

  /* Гасик стоїть поруч зі своєю реплікою. */
  [data-hasyk] {
    margin-left: -6px;
    translate: none !important;
  }
`;

const Bubble = styled.div`
  position: relative;
  flex: 1;
  min-width: 0;
  padding: 12px 14px 12px 16px;
  border-radius: 18px;
  background: var(--m-card);
  color: var(--m-label);
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.28);

  /* Хвостик репліки в бік Гасика. */
  &::before {
    content: "";
    position: absolute;
    left: -8px;
    bottom: 22px;
    border-top: 8px solid transparent;
    border-bottom: 8px solid transparent;
    border-right: 9px solid var(--m-card);
  }

  h2 {
    margin: 0;
    padding-right: 28px;
    font-size: 17px;
    line-height: 1.3;
    font-weight: 700;
    text-wrap: balance;
  }

  p {
    margin: 6px 0 0;
    font-size: 15px;
    line-height: 1.45;
    color: var(--m-label-2);
    text-wrap: pretty;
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
  color: var(--m-label-2);
  cursor: pointer;
`;

const Foot = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;

  small {
    margin-right: auto;
    font-size: 13px;
    color: var(--m-label-2);
    font-variant-numeric: tabular-nums;
  }
`;

const Button = styled.button<{ $primary?: boolean }>`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 44px;
  min-height: 40px;
  padding: 0 ${(p) => (p.$primary ? 18 : 10)}px;
  border: none;
  border-radius: 12px;
  background: ${(p) => (p.$primary ? "var(--m-accent)" : "var(--m-surface-2)")};
  color: ${(p) => (p.$primary ? "var(--m-on-accent)" : "var(--m-label)")};
  font: inherit;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
`;

/** Де зараз елемент кроку. Стежить за ним, доки екран вантажиться й гортається. */
function useTargetBox(selector: string | undefined) {
  const [found, setFound] = useState<{ selector?: string; box?: Box; missing?: boolean }>({});

  useEffect(() => {
    if (!selector) return;
    let frame = 0;
    let shown: HTMLElement | undefined;
    let last = "";
    const started = performance.now();
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const el = findTarget(selector);
      if (!el) {
        // Такого блоку тут немає (права, порожній акаунт): скажемо без підсвітки.
        if (performance.now() - started > 4000 && last !== "missing") {
          last = "missing";
          setFound({ selector, missing: true });
        }
        return;
      }
      let r = el.getBoundingClientRect();
      const hidden = r.top < 0 || r.bottom > window.innerHeight;
      if (el !== shown || (hidden && performance.now() - started < 1500)) {
        shown = el;
        el.scrollIntoView({ block: r.height > window.innerHeight * 0.5 ? "start" : "center" });
        r = el.getBoundingClientRect();
      }
      const box = { top: r.top - PAD, left: r.left - PAD, width: r.width + 2 * PAD, height: r.height + 2 * PAD };
      const key = `${box.top},${box.left},${box.width},${box.height}`;
      if (key !== last) {
        last = key;
        setFound({ selector, box });
      }
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [selector]);

  return found.selector === selector ? found : {};
}

function place(box: Box | undefined, width: number, height: number) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const clamp = (value: number, max: number) => Math.max(GAP, Math.min(value, max - GAP));
  if (!box) return { left: (vw - width) / 2, top: clamp((vh - height) / 2, vh - height) };
  // Пункт бокового меню: репліка стає праворуч від нього.
  if (vw > 767 && box.left + box.width < 320) return { left: box.left + box.width + GAP + 4, top: clamp(box.top + box.height / 2 - height / 2, vh - height) };
  const left = clamp(box.left + box.width / 2 - width / 2, vw - width);
  const below = box.top + box.height + GAP;
  if (below + height <= vh - GAP) return { left, top: below };
  const above = box.top - GAP - height;
  if (above >= GAP) return { left, top: above };
  return { left, top: vh - height - GAP };
}

interface TourProps {
  label: string;
  steps: TourStep[];
  finish: string;
  /** done: пройшли до кінця, а не закрили. */
  onClose: (done: boolean) => void;
}

export function Tour({ label, steps, finish, onClose }: TourProps) {
  const [index, setIndex] = useState(0);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const guide = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const step = steps[Math.min(index, steps.length - 1)];
  const last = index >= steps.length - 1;
  const onPage = !step.path || step.path === pathname;
  const { box, missing } = useTargetBox(onPage ? step.target : undefined);
  const ready = onPage && (!step.target || !!box || !!missing);

  useEffect(() => {
    if (step.path && step.path !== pathname) navigate(step.path, { replace: true });
  }, [step.path, pathname, navigate]);

  // Застосунок під туром не натискається й не читається.
  useEffect(() => {
    const root = document.getElementById("root");
    root?.setAttribute("inert", "");
    // «Вітаю, …» після входу накривало б репліку, а вітає тут уже Гасик.
    toast.remove();
    return () => root?.removeAttribute("inert");
  }, []);

  // Висота репліки залежить від тексту й картинки: від неї залежить, де стати.
  useLayoutEffect(() => {
    const el = guide.current;
    if (!el) return;
    const measure = () => setSize({ width: el.offsetWidth, height: el.offsetHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (ready) next.current?.focus({ preventScroll: true });
  }, [ready, index]);

  const hole = box ?? { top: window.innerHeight / 2, left: window.innerWidth / 2, width: 0, height: 0 };

  return createPortal(
    <Layer role="dialog" aria-modal="true" aria-label={label} onKeyDown={(e) => e.key === "Escape" && onClose(false)}>
      <Hole $on={!!box} style={hole} />
      <Guide ref={guide} style={{ ...place(box, size.width, size.height), visibility: ready ? "visible" : "hidden" }}>
        <Hasyk key={step.pose} pose={step.pose} width={92} plays={2} />
        <Bubble aria-live="polite">
          <h2>{step.title}</h2>
          <p>{missing && step.fallback ? step.fallback : step.text}</p>
          <Close type="button" aria-label="Закрити знайомство" onClick={() => onClose(false)}>
            <HiXMark size={20} aria-hidden="true" />
          </Close>
          <Foot>
            <small>
              {index + 1} з {steps.length}
            </small>
            {index > 0 && (
              <Button type="button" aria-label="Назад" onClick={() => setIndex(index - 1)}>
                <HiArrowLeft size={18} aria-hidden="true" />
              </Button>
            )}
            <Button ref={next} type="button" $primary onClick={() => (last ? onClose(true) : setIndex(index + 1))}>
              {last ? finish : "Далі"}
            </Button>
          </Foot>
        </Bubble>
      </Guide>
    </Layer>,
    document.body,
  );
}
