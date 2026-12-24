import { createGlobalStyle } from "styled-components";

// Токени мобільного інтерфейсу. Префікс --m- не перетинається зі старими --color-*.
//
// Правило: одне спокійне тло екрана (--m-bg) і один відтінок поверх нього
// (--m-surface) — для полів, перемикачів і головної суми. Списки лежать просто
// на тлі, без карток. Акцент — лише дії, вибране та доходи.
export const MobileTokens = createGlobalStyle`
  :root {
    --m-font: -apple-system, BlinkMacSystemFont, "SF Pro Text", Inter, system-ui, sans-serif;

    --m-bg: #ffffff;
    /* Тло застосунку на ПК, на якому лежать панелі. */
    --m-canvas: #f1f4f2;
    --m-surface: #f3f5f4;
    --m-surface-2: #e9edeb;
    --m-label: #17201c;
    --m-label-2: #5a6660;
    --m-label-3: #87928c;
    --m-placeholder: #69746e;
    --m-switch-off: #c3ccc7;
    --m-separator: #e3e8e5;
    --m-fill: #edf0ee;
    --m-segment-active: #ffffff;
    --m-overlay: rgba(12, 20, 16, 0.4);

    --m-accent: #047857;
    --m-accent-soft: #e4f2ec;
    --m-on-accent: #ffffff;
    --m-danger: #c4281c;
    --m-warn: #a14708;

    /* Графіки: витрати теплі, доходи зелені, порівняння сіре. */
    --m-chart-expense: #e2763a;
    --m-chart-income: #1c9a6c;
    --m-chart-before: #98a49d;

    --m-tabbar-bg: #ffffff;
    --m-tabbar-border: #e3e8e5;
    --m-tabbar-h: 58px;
    --m-navbar-h: 48px;
    --m-gutter: 20px;

    --m-radius-group: 14px;
    --m-radius-card: 20px;
    --m-radius-tile: 10px;

    /* Скільки чорнила додати до кольору категорії, щоб бліді іконки читались. */
    --m-tile-ink: #17201c;
    --m-tile-mix: 62%;

    --m-tint-green-bg: #e4f2ec;
    --m-tint-green-fg: #047857;
    --m-tint-orange-bg: #fbeee3;
    --m-tint-orange-fg: #a14708;
    --m-tint-blue-bg: #e8eefb;
    --m-tint-blue-fg: #1d4ed8;
    --m-tint-yellow-bg: #fbf3d8;
    --m-tint-yellow-fg: #855108;
    --m-tint-gray-bg: #edf0ee;
    --m-tint-gray-fg: #3b4741;
  }

  [data-theme="dark"] {
    --m-bg: #0f1311;
    --m-canvas: #070a09;
    --m-surface: #1a201d;
    --m-surface-2: #252c28;
    --m-label: #f1f5f3;
    --m-label-2: #a5b0aa;
    --m-label-3: #748079;
    --m-placeholder: #909c95;
    --m-switch-off: #46514b;
    --m-separator: #29312d;
    --m-fill: #222925;
    --m-segment-active: #3b4640;
    --m-overlay: rgba(0, 0, 0, 0.6);

    --m-accent: #46cf93;
    --m-accent-soft: #173327;
    --m-on-accent: #04170e;
    --m-danger: #ff8278;
    --m-warn: #f5ad5c;

    --m-chart-expense: #f0915a;
    --m-chart-income: #46cf93;
    --m-chart-before: #748079;

    --m-tabbar-bg: #0f1311;
    --m-tabbar-border: #29312d;

    --m-tile-ink: #ffffff;
    --m-tile-mix: 72%;

    --m-tint-green-bg: #173327;
    --m-tint-green-fg: #46cf93;
    --m-tint-orange-bg: #38260f;
    --m-tint-orange-fg: #f5ad5c;
    --m-tint-blue-bg: #18263f;
    --m-tint-blue-fg: #86b4ff;
    --m-tint-yellow-bg: #332b0d;
    --m-tint-yellow-fg: #ecc94b;
    --m-tint-gray-bg: #222925;
    --m-tint-gray-fg: #d5ddd9;
  }

  /* Прокручується лише контейнер застосунку, не документ. Глобальний
     body { min-height: 100vh } у Safari вищий за видиму частину, тож документ
     прокручувався й панель «‹ Назад» виїжджала за верхній край. */
  html,
  body,
  #root {
    height: 100%;
    min-height: 0;
    overflow: hidden;
  }

  body {
    background: var(--m-bg);
  }

  button,
  a,
  label,
  input,
  select,
  textarea {
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
  }

  /* Глобальна смуга прокрутки 12px (для ПК) з'їдала правий край кожного
     екрана й панелі: на телефоні смуги немає. */
  @media (max-width: 767px) {
    *::-webkit-scrollbar {
      width: 0 !important;
      height: 0 !important;
      display: none !important;
    }

    * {
      scrollbar-width: none;
    }
  }

  /* На ПК смуга тонка й лише там, де є що гортати. */
  @media (min-width: 768px) {
    * {
      scrollbar-width: thin;
      scrollbar-color: var(--m-switch-off) transparent;
    }
  }

  /* Фокус з клавіатури: одне видиме кільце всюди. Поля в рядках підсвічує
     сам рядок (див. Group), тому власного кільця не мають. */
  :is([data-m-screen], [data-vaul-drawer], [data-m-tabbar], [data-popover])
    :is(button, a, [role="button"], [tabindex="0"]):focus-visible {
    outline: 2px solid var(--m-accent) !important;
    outline-offset: 2px;
    box-shadow: none !important;
  }

  :is([data-m-screen], [data-vaul-drawer]) [data-row]:focus-visible {
    outline-offset: -2px;
  }

  :is([data-m-screen], [data-vaul-drawer]) :is(input, textarea):focus-visible {
    box-shadow: none !important;
  }

  :is([data-m-screen], [data-vaul-drawer]) :is(input, textarea) {
    caret-color: var(--m-accent);
  }

  :is([data-m-screen], [data-vaul-drawer]) textarea:focus-visible {
    background: color-mix(in srgb, var(--m-accent) 9%, var(--m-surface));
  }

  /* Дата й час: значення справа, як в інших рядках. Без явної ширини поле
     в iOS Safari розпирає всю панель. */
  [data-vaul-drawer] input[type="date"] {
    position: relative;
    flex: 0 1 auto;
    width: 9em;
    text-align: right;
  }

  [data-vaul-drawer] input::-webkit-date-and-time-value {
    margin: 0;
    text-align: right;
  }

  [data-vaul-drawer] input::-webkit-datetime-edit {
    flex: 1;
    width: 100%;
    text-align: right;
  }

  /* Піктограма календаря невидима, але накриває все поле: дотик будь-де
     відкриває вибір дати. */
  [data-vaul-drawer] input[type="date"]::-webkit-calendar-picker-indicator {
    position: absolute;
    inset: 0;
    width: auto;
    height: auto;
    margin: 0;
    padding: 0;
    opacity: 0;
  }

  /* Поле в рядку не має власного кільця: підсвічується весь рядок. Окреме
     поле (сума, назва) отримує лінію під текстом. */
  :is([data-m-screen], [data-vaul-drawer])
    :is(input:not([type="checkbox"], [type="radio"], [type="range"]), textarea):focus-visible {
    outline: none !important;
  }

  [data-row]:has(input:focus-visible) {
    background: color-mix(in srgb, var(--m-accent) 9%, var(--m-surface));
  }

  :is([data-m-screen], [data-vaul-drawer]) input[data-lone]:focus-visible {
    box-shadow: 0 2px 0 var(--m-accent) !important;
  }

  @media (min-width: 768px) {
    [data-vaul-drawer] [data-row] :is(input, textarea) {
      font-size: 15px;
    }
  }

  [data-vaul-drawer] input[type="date"][value=""] {
    color: var(--m-placeholder);
  }

  @media (prefers-reduced-motion: reduce) {
    [data-vaul-drawer],
    [data-vaul-overlay] {
      animation-duration: 1ms !important;
      transition-duration: 1ms !important;
    }
  }
`;

export type Tint = "green" | "orange" | "blue" | "yellow" | "gray";
