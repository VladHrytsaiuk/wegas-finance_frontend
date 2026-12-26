/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

declare const __BUILD_ID__: string;

interface Window {
  /** Оновити збережену копію застосунку (index.html). false — не можна або щойно пробували. */
  repairApp?: () => Promise<boolean>;
}
