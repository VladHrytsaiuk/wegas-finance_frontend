import { css } from "styled-components";

// Один каркас для всіх розділів ПК: спокійне тло, на ньому білі панелі. Ширина,
// відступи й місце заголовка скрізь однакові, тож між розділами нічого не стрибає.

/** Найбільша ширина вмісту на великих екранах. */
export const FRAME_MAX = 1760;
export const FRAME_GAP = 16;
/** Ширина деталей операції: колонка в «Операціях» і панель поверх інших екранів. */
export const DETAIL_WIDTH = "clamp(380px, 30vw, 520px)";

export const panelSurface = css`
  background: var(--m-bg);
  border: 1px solid var(--m-separator);
  border-radius: 16px;
  box-sizing: border-box;
`;

/** Рамка розділу: по центру вікна, з однаковими полями. */
export const frame = css`
  width: 100%;
  max-width: ${FRAME_MAX}px;
  margin: 0 auto;
  padding: ${FRAME_GAP}px;
  box-sizing: border-box;
`;
