import { useEffect, useRef, useState } from "react";
import styled from "styled-components";

// Гасик, бобер-помічник WEGAS Finance. Спершу одразу видно картинку, рух
// довантажується окремо й починається з того самого кадру. Програвши кілька
// разів, Гасик завмирає: постійний рух біля цифр заважає читати.

export type HasykPose =
  | "biudzhet" | "borh" | "cheky" | "investytsii" | "kava" | "komunalka" | "moneta" | "nema-internetu" | "perekaz" | "pokupky" | "pomylka"
  | "poshuk" | "privit" | "rekord" | "rodyna" | "spokiy" | "statystyka" | "sviata" | "tsil" | "tykho" | "uspikh" | "vidkladaiemo"
  | "zakhyst" | "zavantazhennia";

/** Кадр, з якого анімація починається й на якому спиняється (dev-tools/e2e/tools/hasyk_stills.js). */
const REST = 0.45;

/** Полотна, вищі чи ширші за звичайні 700 × 780. */
const CANVAS: Partial<Record<HasykPose, [number, number]>> = {
  rodyna: [1900, 820],
  tsil: [700, 890],
  perekaz: [700, 840],
  zavantazhennia: [700, 820],
};

const Box = styled.div<{ $width: number }>`
  position: relative;
  flex-shrink: 0;
  width: ${(p) => p.$width}px;
  max-width: 100%;
  pointer-events: none;

  img,
  svg {
    display: block;
    width: 100% !important;
    height: 100% !important;
  }

  img[hidden] {
    visibility: hidden;
  }

  & > div {
    position: absolute;
    inset: 0;
  }
`;

const wantsMotion = () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

interface HasykProps {
  pose: HasykPose;
  /** Ширина в пікселях; висота — за пропорціями малюнка. */
  width?: number;
  /** Скільки разів програти. */
  plays?: number;
  className?: string;
}

export function Hasyk({ pose, width = 180, plays = 2, className }: HasykProps) {
  const stage = useRef<HTMLDivElement>(null);
  const [moving, setMoving] = useState(false);
  const [w, h] = CANVAS[pose] ?? [700, 780];

  useEffect(() => {
    if (!wantsMotion()) return;
    let stop: (() => void) | undefined;
    let gone = false;

    Promise.all([
      import("lottie-web/build/player/lottie_light"),
      fetch(`/OurBranding/hasyk-lottie/${pose}.json`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))),
    ])
      .then(([{ default: lottie }, animationData]) => {
        if (gone || !stage.current) return;
        const animation = lottie.loadAnimation({ container: stage.current, renderer: "svg", loop: true, autoplay: false, animationData });
        const rest = Math.round(animation.totalFrames * REST);
        let played = 0;
        animation.addEventListener("loopComplete", () => {
          played += 1;
        });
        animation.addEventListener("enterFrame", () => {
          if (played < plays || animation.currentFrame < rest) return;
          // goToAndStop сам повідомляє про кадр: без цього обробник викликав би себе без кінця.
          played = -Infinity;
          animation.goToAndStop(rest, true);
        });
        animation.goToAndPlay(rest, true);
        setMoving(true);
        stop = () => animation.destroy();
      })
      // Без мережі чи після оновлення версії лишається картинка: її досить.
      .catch(() => undefined);

    return () => {
      gone = true;
      stop?.();
      setMoving(false);
    };
  }, [pose, plays]);

  return (
    <Box $width={width} style={{ aspectRatio: `${w} / ${h}` }} className={className} aria-hidden="true" data-hasyk={pose}>
      <img src={`/hasyk/${pose}.svg`} alt="" width={w} height={h} hidden={moving} />
      <div ref={stage} />
    </Box>
  );
}
