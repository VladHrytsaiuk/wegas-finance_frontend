import { createGlobalStyle } from "styled-components";

export const GlobalStyle = createGlobalStyle`
:root {
  color-scheme: light;
  --radius-sm: 6px;
  --radius-md: 8px;
  --border-radius-sm: 6px;
  --border-radius-md: 8px;
  --border-radius-lg: 12px;
  --font-mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;

  /* Та сама палітра, що й у мобільній версії (mobile/tokens.ts): одне спокійне
     тло, білі поверхні, зелений — лише дії, вибране й доходи. */
  --color-bg-page: #eef2f0;
  --color-bg-surface: #ffffff;
  --color-bg-surface-secondary: #eef2f0;
  --color-bg-secondary: #edf0ee;
  --color-bg-subtle: #eef2f0;
  --color-bg-main: #ffffff;
  --color-bg-hover: #edf0ee;
  --color-bg-active: #e3e8e5;
  --color-bg-inverse: #22223b;
  --color-text-main: #22223b;
  --color-text-secondary: #5c6372;
  --color-text-tertiary: #666d7b;
  --color-text-light: #9aa59f;
  --color-text-inverse: #ffffff;
  --color-border: #e3e8e5;
  --color-border-light: #edf0ee;
  --color-brand-50: #eef6f2;
  --color-brand-100: #dcefe6;
  --color-brand-200: #b5dccb;
  --color-brand-300: #7cc3a5;
  --color-brand-400: #3aa27a;
  --color-brand-500: #00875f;
  --color-brand-600: #006d4f;
  --color-brand-700: #005c43;
  --color-brand-800: #004a36;
  --color-brand-900: #00382a;
  --color-success: #006d4f;
  --color-success-50: #eef6f2;
  --color-success-100: #dcefe6;
  --color-success-200: #b5dccb;
  --color-success-700: #005c43;
  --color-green-50: #eef6f2;
  --color-green-100: #dcefe6;
  --color-green-200: #b5dccb;
  --color-green-500: #00875f;
  --color-green-600: #006d4f;
  --color-green-700: #005c43;
  --color-green-800: #004a36;
  --color-red-50: #fdf1ef;
  --color-red-100: #fbe0dc;
  --color-red-200: #f4c2bb;
  --color-red-300: #ea968b;
  --color-red-400: #dd6557;
  /* Червона заливка під білим текстом: однакова в обох темах. */
  --color-danger-fill: #c4281c;
  --color-danger-fill-hover: #a81f15;
  --color-red-500: #d23d2f;
  --color-red-600: #c4281c;
  --color-red-700: #a81f15;
  --color-red-800: #861a12;
  --color-danger-100: #fbe0dc;
  --color-danger-300: #ea968b;
  --color-danger-500: #d23d2f;
  --color-danger-600: #c4281c;
  --color-danger-700: #a81f15;
  --color-error: #c4281c;
  --color-error-50: #fdf1ef;
  --color-error-200: #f4c2bb;
  --color-yellow-50: #fbf6e6;
  --color-yellow-100: #f7ebc6;
  --color-yellow-200: #eed795;
  --color-yellow-500: #c08a12;
  --color-yellow-600: #996a08;
  --color-yellow-700: #7f5607;
  --color-yellow-800: #664406;
  --color-yellow-900: #4c3305;
  --color-warning: #b4600c;
  --color-warning-light: #fdf3e7;
  --color-warning-dark: #8a4408;
  --color-orange-50: #fdf3e7;
  --color-orange-300: #eeb07a;
  --color-orange-500: #c96a12;
  --color-orange-600: #a14708;
  --color-orange-700: #863a06;
  --color-blue-50: #eef3fd;
  --color-blue-100: #dbe6fb;
  --color-blue-200: #b9cdf7;
  --color-blue-500: #3b6fe0;
  --color-blue-600: #1d4ed8;
  --color-blue-700: #1e40af;
  --color-purple-50: #f4f0fd;
  --color-purple-500: #7c5cd6;
  --color-purple-600: #6440c4;
  --color-purple-700: #5132a6;
  --color-grey-0: #ffffff;
  --color-grey-50: #eef2f0;
  --color-grey-100: #edf0ee;
  --color-grey-200: #e3e8e5;
  --color-grey-400: #858b99;
  --color-grey-500: #666d7b;
  --color-grey-600: #5c6372;
  --color-grey-700: #3d3f55;
  --color-grey-800: #2c2d45;
  --color-grey-900: #22223b;
  --color-transfer-out: #1d4ed8;
  --color-transfer-in: #1d6fae;

  /* Тіні лише в того, що справді лежить поверх: меню, вікна. */
  --shadow-sm: none;
  --shadow-md: 0 2px 10px rgba(12, 20, 16, 0.07);
  --shadow-lg: 0 10px 30px rgba(12, 20, 16, 0.12);
  --shadow-xl: 0 18px 50px rgba(12, 20, 16, 0.18);
}

[data-theme="dark"] {
  color-scheme: dark;
  --color-bg-page: #0f1513;
  --color-bg-surface: #181e1b;
  --color-bg-surface-secondary: #141917;
  --color-bg-secondary: #222925;
  --color-bg-subtle: #141917;
  --color-bg-main: #181e1b;
  --color-bg-hover: #222925;
  --color-bg-active: #2b3430;
  --color-bg-inverse: #f1f5f3;
  --color-text-main: #f1f5f3;
  --color-text-secondary: #b3bdb8;
  --color-text-tertiary: #98a49d;
  --color-text-light: #6d7972;
  --color-text-inverse: #22223b;
  --color-border: #29312d;
  --color-border-light: #222925;
  --color-brand-50: #152620;
  --color-brand-100: #1a3329;
  --color-brand-200: #24493a;
  --color-brand-300: #2f6d53;
  --color-brand-400: #3ed9a6;
  --color-brand-500: #08a874;
  --color-brand-600: #008f65;
  --color-brand-700: #3ed9a6;
  --color-brand-800: #8fe3bf;
  --color-brand-900: #c2f1dc;
  --color-success: #0ac98c;
  --color-success-50: #152620;
  --color-success-100: #1a3329;
  --color-success-200: #24493a;
  --color-success-700: #8fe3bf;
  --color-green-50: #152620;
  --color-green-100: #1a3329;
  --color-green-200: #24493a;
  --color-green-500: #0ac98c;
  --color-green-600: #0ac98c;
  --color-green-700: #3ed9a6;
  --color-green-800: #8fe3bf;
  --color-red-50: #2a1715;
  --color-red-100: #3a1e1b;
  --color-red-200: #5a2c27;
  --color-red-300: #8f473f;
  --color-red-400: #ff8278;
  --color-red-500: #ff8278;
  --color-red-600: #ff8278;
  --color-red-700: #ff968d;
  --color-red-800: #ffb3ac;
  --color-danger-100: #3a1e1b;
  --color-danger-300: #8f473f;
  --color-danger-500: #d23d2f;
  --color-danger-600: #ff8278;
  --color-danger-700: #ff968d;
  --color-error: #ff8278;
  --color-error-50: #2a1715;
  --color-error-200: #5a2c27;
  --color-yellow-50: #28220f;
  --color-yellow-100: #352c10;
  --color-yellow-200: #574816;
  --color-yellow-500: #ecc94b;
  --color-yellow-600: #ecc94b;
  --color-yellow-700: #f3da7d;
  --color-yellow-800: #f8e7a9;
  --color-yellow-900: #fbf1cd;
  --color-warning: #f5ad5c;
  --color-warning-light: #2d2010;
  --color-warning-dark: #f8c68d;
  --color-orange-50: #2d2010;
  --color-orange-300: #8a5a24;
  --color-orange-500: #f5ad5c;
  --color-orange-600: #f5ad5c;
  --color-orange-700: #f8c68d;
  --color-blue-50: #161f30;
  --color-blue-100: #1b2a45;
  --color-blue-200: #274070;
  --color-blue-500: #86b4ff;
  --color-blue-600: #86b4ff;
  --color-blue-700: #a9caff;
  --color-purple-50: #201a30;
  --color-purple-500: #b49cf5;
  --color-purple-600: #b49cf5;
  --color-purple-700: #cbb9f9;
  --color-grey-0: #181e1b;
  --color-grey-50: #141917;
  --color-grey-100: #222925;
  --color-grey-200: #29312d;
  --color-grey-400: #748079;
  --color-grey-500: #98a49d;
  --color-grey-600: #b3bdb8;
  --color-grey-700: #d0d8d4;
  --color-grey-800: #e3e9e6;
  --color-grey-900: #f1f5f3;
  --color-transfer-out: #86b4ff;
  --color-transfer-in: #7cc4f5;

  --shadow-sm: none;
  --shadow-md: 0 2px 10px rgba(0, 0, 0, 0.35);
  --shadow-lg: 0 10px 30px rgba(0, 0, 0, 0.45);
  --shadow-xl: 0 18px 50px rgba(0, 0, 0, 0.55);
}

/* GLOBAL RESET & BASICS */
* {
box-sizing: border-box;
padding: 0;
margin: 0;
}

body {
font-family: "Onest", system-ui, -apple-system, "Segoe UI", sans-serif;
background-color: var(--color-bg-page);
color: var(--color-text-main);
min-height: 100dvh;
font-size: 16px;
line-height: 1.5;
overflow-x: hidden;
}

button, input, textarea, select { font-family: inherit; }
h1, h2, h3 { text-wrap: balance; }
ul { list-style: none; }
a { text-decoration: none; color: inherit; }

/* SCROLLBAR STYLING */
::-webkit-scrollbar {
width: 12px;
height: 12px;
}

::-webkit-scrollbar-track {
background: var(--color-bg-page);
}

::-webkit-scrollbar-thumb {
background-color: var(--color-text-light);
border-radius: 10px;
border: 3px solid var(--color-bg-page);
}

::-webkit-scrollbar-thumb:hover {
background-color: var(--color-text-main);
}

::-webkit-scrollbar-corner {
background-color: var(--color-bg-page);
}

/* Авто-фокус для селектів при пошуку (курсор на першому елементі) */
[data-autofocus="true"] {
  background-color: var(--color-brand-50) !important;
  box-shadow: inset 0 0 0 1px var(--color-brand-500) !important;
  outline: none !important;
}

/* Фокус з клавіатури: одне видиме кільце для всього, що можна натиснути. */
button:focus-visible,
a:focus-visible,
[role="button"]:focus-visible,
[role="option"]:focus-visible,
input:focus-visible,
textarea:focus-visible,
[tabindex="0"]:focus-visible {
  outline: 2px solid var(--color-brand-600) !important;
  outline-offset: 2px;
}

input:focus-visible,
textarea:focus-visible {
  outline-offset: 0;
}

[data-theme="dark"] :is(button, a, input, textarea, [role="button"], [role="option"], [tabindex="0"]):focus-visible {
  outline-color: var(--color-brand-400) !important;
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 1ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 1ms !important;
    scroll-behavior: auto !important;
  }
}
`;
