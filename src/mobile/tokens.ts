import { createGlobalStyle } from "styled-components";

// Токени мобільного інтерфейсу. Префікс --m- не перетинається зі старими --color-*.
//
// Кольори бренду WEGAS Finance (public/OurBranding/tokens.css).
//
// Правило: спокійне тло й білі картки на ньому. На ПК картка — це панель
// (--m-bg), а --m-surface відтіняє поля всередині неї. На телефоні навпаки:
// --m-bg сам є тлом, а картки, поля й списки (--m-card, --m-surface) білі.
// Акцент — лише дії, вибране та доходи.
export const MobileTokens = createGlobalStyle`
  :root {
    --m-font: "Onest", system-ui, -apple-system, "Segoe UI", sans-serif;

    --m-bg: #ffffff;
    /* Картка чи меню поверх тла. */
    --m-card: #ffffff;
    /* Тло застосунку на ПК, на якому лежать панелі. */
    --m-canvas: #eef2f0;
    --m-surface: #f3f5f4;
    --m-surface-2: #e9edeb;
    --m-label: #22223b;
    --m-label-2: #5c6372;
    --m-label-3: #858b99;
    --m-placeholder: #666d7b;
    --m-switch-off: #c3ccc7;
    --m-separator: #e3e8e5;
    --m-fill: #edf0ee;
    /* Пошук і чіпи: лежать просто на тлі екрана. */
    --m-field: #edf0ee;
    --m-segment-active: #ffffff;
    --m-overlay: rgba(12, 20, 16, 0.4);

    --m-accent: #006d4f;
    --m-accent-soft: #def0e9;
    --m-on-accent: #ffffff;
    /* Фірмове зелене тло: заставка, вхід, картка Гасика. Однакове в обох темах. */
    --m-brand: #006d4f;
    --m-on-brand: #ffffff;
    --m-on-brand-2: #d5ebe3;
    --m-brand-button: #0ac98c;
    --m-on-brand-button: #04170e;
    --m-danger: #c4281c;
    --m-warn: #a14708;

    /* Графіки: витрати теплі, доходи зелені, порівняння сіре. */
    --m-chart-expense: #ea6416;
    --m-chart-income: #00a070;
    --m-chart-before: #98a49d;

    /* Види активів: сталий колір за видом, а не за місцем у списку. Порядок
       перевірено на розрізнення при порушеннях сприйняття кольору. */
    --m-asset-1: #257de0;
    --m-asset-2: #f47230;
    --m-asset-3: #00b894;
    --m-asset-4: #f2a600;
    --m-asset-5: #ee7fac;
    --m-asset-6: #008a17;
    --m-asset-7: #6a4ce2;
    --m-asset-8: #ec4647;

    --m-tabbar-bg: #ffffff;
    --m-tabbar-border: #e3e8e5;
    --m-tabbar-h: 58px;
    --m-navbar-h: 48px;
    --m-gutter: 20px;

    --m-radius-group: 14px;
    --m-radius-card: 20px;
    --m-radius-tile: 10px;

    /* Скільки чорнила додати до кольору категорії, щоб бліді іконки читались. */
    --m-tile-ink: #22223b;
    --m-tile-mix: 62%;
    --m-sticker-bg: 100%;
    --m-sticker-fg: 0%;

    --m-tint-green-bg: #def0e9;
    --m-tint-green-fg: #006d4f;
    --m-tint-orange-bg: #fbeee3;
    --m-tint-orange-fg: #a14708;
    --m-tint-blue-bg: #e8eefb;
    --m-tint-blue-fg: #1d4ed8;
    --m-tint-yellow-bg: #fbf3d8;
    --m-tint-yellow-fg: #855108;
    --m-tint-gray-bg: #edf0ee;
    --m-tint-gray-fg: #3d3f55;
  }

  [data-theme="dark"] {
    --m-bg: #0f1513;
    --m-card: #0f1513;
    --m-canvas: #0b0d0d;
    --m-surface: #1a201d;
    --m-surface-2: #252c28;
    --m-label: #f1f5f3;
    --m-label-2: #a5b0aa;
    --m-label-3: #748079;
    --m-placeholder: #909c95;
    --m-switch-off: #46514b;
    --m-separator: #29312d;
    --m-fill: #222925;
    --m-field: #222925;
    --m-segment-active: #3b4640;
    --m-overlay: rgba(0, 0, 0, 0.6);

    --m-accent: #0ac98c;
    --m-accent-soft: #173327;
    --m-on-accent: #04170e;
    --m-danger: #ff8278;
    --m-warn: #f5ad5c;

    --m-chart-expense: #ff8246;
    --m-chart-income: #0ac98c;
    --m-chart-before: #748079;

    --m-asset-1: #338ced;
    --m-asset-2: #e76624;
    --m-asset-3: #00a888;
    --m-asset-4: #d28e05;
    --m-asset-5: #e24d8b;
    --m-asset-6: #0aac23;
    --m-asset-7: #9887ef;
    --m-asset-8: #eb6263;

    --m-tabbar-bg: #0f1513;
    --m-tabbar-border: #29312d;

    --m-tile-ink: #ffffff;
    --m-tile-mix: 72%;
    --m-sticker-bg: 20%;
    --m-sticker-fg: 100%;

    --m-tint-green-bg: #173327;
    --m-tint-green-fg: #0ac98c;
    --m-tint-orange-bg: #38260f;
    --m-tint-orange-fg: #f5ad5c;
    --m-tint-blue-bg: #18263f;
    --m-tint-blue-fg: #86b4ff;
    --m-tint-yellow-bg: #332b0d;
    --m-tint-yellow-fg: #ecc94b;
    --m-tint-gray-bg: #222925;
    --m-tint-gray-fg: #d5ddd9;
  }

  @media (max-width: 767px) {
    :root {
      --m-bg: #eef2f0;
      --m-surface: #ffffff;
      --m-surface-2: #e2e8e5;
      --m-fill: #e0e6e3;
      --m-field: #ffffff;
      --m-separator: #e6ebe8;
      --m-tint-gray-bg: #edf1ef;
    }

    [data-theme="dark"] {
      --m-bg: #0b0d0d;
      --m-card: #161c1a;
      --m-surface: #161c1a;
      --m-surface-2: #29312e;
      --m-fill: #212927;
      --m-field: #161c1a;
      --m-separator: #262e2b;
      --m-tint-gray-bg: #252d2a;
      --m-tabbar-bg: #111615;
    }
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
