// Що за пристрій і чи відкрито застосунок з іконки: від цього залежать підказки.

export const isInstalled = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;

const isIpad = () => /macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
export const isApplePhone = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || isIpad();
export const isAndroid = () => /android/i.test(navigator.userAgent);

/** Як назвати цей пристрій у списку. */
export function deviceName() {
  const ua = navigator.userAgent;
  if (isIpad() || /ipad/i.test(ua)) return "iPad";
  if (/iphone|ipod/i.test(ua)) return "iPhone";
  if (/android/i.test(ua)) return "Телефон Android";
  if (/macintosh/i.test(ua)) return "Mac";
  if (/windows/i.test(ua)) return "Компʼютер Windows";
  return "Компʼютер";
}
