import { useEffect, useRef, useState } from "react";
import styled from "styled-components";

// Гасик, бобер-помічник WEGAS Finance. Спершу одразу видно картинку, рух
// довантажується окремо й починається з того самого, першого кадру. Програвши кілька
// разів, Гасик завмирає: постійний рух біля цифр заважає читати.

export type HasykPose =
  | "aktyvy" | "aptechka" | "biudzhet" | "biudzhet-spokiy" | "borh" | "borhiv-nema" | "cheky" | "donka" | "investytsii" | "katehorii" | "kava" | "komunalka" | "moneta" | "nema-internetu" | "perekaz" | "pokupky" | "pomylka"
  | "poshuk" | "privit" | "rekord" | "rodyna" | "shablony" | "spokiy" | "statystyka" | "sviata" | "syn" | "tsil" | "tykho" | "uspikh" | "vidkladaiemo"
  | "vishlist" | "zakhyst" | "zavantazhennia"
  | "bank" | "doroha-do-tsili" | "investytsii-vitaiemo" | "nezvychno" | "oplata-telefonom" | "pidpyska" | "platizh-skoro" | "podorozhchalo" | "pokazuie" | "spovishchennia" | "telefon" | "telegram"
  | "temp-biudzhetu" | "tyzhden" | "vypyska";

/** Полотно, не таке, як звичайне 640 × 640. */
const CANVAS: Partial<Record<HasykPose, [number, number]>> = {
  rodyna: [1600, 600],
};

/**
 * Хвіст праворуч відсуває тулуб від середини малюнка, і під заголовком по центру
 * Гасик здається зсунутим. Вирівнюємо за тулубом: на скільки відсотків ширини
 * посунути праворуч. Пози з предметом збоку (календар, лампочка) уже врівноважені.
 */
const SHIFT: Partial<Record<HasykPose, number>> = {
  biudzhet: 8,
  "biudzhet-spokiy": 7.5,
  cheky: 7.5,
  investytsii: 8,
  kava: 7.5,
  moneta: 8.5,
  pidpyska: 7.5,
  podorozhchalo: 8,
  pokupky: 8,
  pomylka: 8,
  poshuk: 7.5,
  privit: 8,
  spokiy: 7.5,
  statystyka: 8,
  sviata: 8,
  telefon: 8,
  "temp-biudzhetu": 8,
  tykho: 7,
  tyzhden: 8,
  vidkladaiemo: 5,
  vishlist: 4,
  zakhyst: 8,
  zavantazhennia: 6.5,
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
  /** Скільки разів програти; типово рухається весь час. Обмежуємо лише поруч із сумами. */
  plays?: number;
  className?: string;
}

export function Hasyk({ pose, width = 180, plays = Infinity, className }: HasykProps) {
  const stage = useRef<HTMLDivElement>(null);
  const [moving, setMoving] = useState(false);
  const [w, h] = CANVAS[pose] ?? [640, 640];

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
        // loop: n — ще n повторів після першого; Infinity lottie читає як «жодного».
        const animation = lottie.loadAnimation({ container: stage.current, renderer: "svg", loop: plays === Infinity || plays - 1, autoplay: true, animationData });
        animation.addEventListener("complete", () => animation.goToAndStop(0, true));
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
    <Box $width={width} style={{ aspectRatio: `${w} / ${h}`, translate: `${SHIFT[pose] ?? 0}% 0` }} className={className} aria-hidden="true" data-hasyk={pose}>
      <img src={`/hasyk/${pose}.svg`} alt="" width={w} height={h} hidden={moving} />
      <div ref={stage} />
    </Box>
  );
}
