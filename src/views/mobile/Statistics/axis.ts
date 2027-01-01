import styled from "styled-components";

// Спільне для всіх графіків: підказка під курсором, шкала й підписи осей.

export const Bubble = styled.div`
  padding: 7px 11px;
  border-radius: 10px;
  background: var(--m-label);
  color: var(--m-bg);
  font-size: 13px;
  line-height: 1.4;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;

  p {
    margin: 0;
  }
  .quiet {
    opacity: 0.75;
  }
  .value {
    font-size: 15px;
    font-weight: 600;
  }
`;

/** Місце під шкалу: на телефоні ощадніше, але «600 тис.» має влізти. */
export const axisWidth = (isMobile: boolean) => (isMobile ? 60 : 62);
export const AXIS = { fontSize: 12, fill: "var(--m-label-2)" };

/** «12 500» → «12,5 тис.»: шкала має читатися одним поглядом. */
export const short = (value: number) => {
  const text = (n: number) => n.toLocaleString("uk-UA", { maximumFractionDigits: 1 });
  if (Math.abs(value) >= 1_000_000) return `${text(value / 1_000_000)}\u00a0млн`;
  if (Math.abs(value) >= 1000) return `${text(value / 1000)}\u00a0тис.`;
  return text(value);
};

/** Кругла верхня межа шкали: 3 рівні кроки, найвищий стовпчик не впирається в стелю. */
export function scale(max: number) {
  if (max <= 0) return { top: 1, ticks: [0] };
  const rough = max / 3;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((n) => n * power).find((n) => n * 3 >= max) ?? rough;
  return { top: step * 3, ticks: [0, step, step * 2, step * 3] };
}
