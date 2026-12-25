import { useEffect, type RefObject } from "react";

/** Менші зміни — це панелі браузера, а не клавіатура. */
const KEYBOARD_MIN = 60;

/**
 * Скільки висоти забрала клавіатура (--m-keyboard) і де тепер видимий низ
 * (--m-keyboard-bottom); поле, в якому пишуть, лишається на видноті. vaul міряє
 * панель посеред її анімації й міг стиснути форму до однієї смуги, тож висоту
 * й низ задає Sheet.
 */
export function useKeyboardInset(active: boolean, body: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const view = window.visualViewport;
    if (!active || !view) return;
    let frame = 0;
    const update = () => {
      // Не innerHeight: з клавіатурою iPhone іноді зменшує і його.
      const covered = view.scale > 1.01 ? 0 : document.documentElement.clientHeight - view.height;
      const keyboard = covered > KEYBOARD_MIN ? covered : 0;
      // iPhone може ще й зсунути сторінку до поля: тоді видимий низ уже нижче.
      const bottom = keyboard ? Math.max(0, keyboard - view.offsetTop) : 0;
      const root = document.documentElement.style;
      root.setProperty("--m-keyboard", `${Math.round(keyboard)}px`);
      root.setProperty("--m-keyboard-bottom", `${Math.round(bottom)}px`);
      if (!keyboard) {
        // Прокручується лише вміст екрана; зсув самої сторінки лишає клавіатура.
        if (window.scrollY) window.scrollTo(0, 0);
        return;
      }
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = body.current;
        const field = document.activeElement;
        if (!box || !field || field === box || !box.contains(field)) return;
        const margin = Number.parseFloat(getComputedStyle(field).scrollMarginBottom) || 12;
        const below = field.getBoundingClientRect().bottom + margin - box.getBoundingClientRect().bottom;
        if (below > 0) box.scrollTop += below;
      });
    };
    update();
    view.addEventListener("resize", update);
    view.addEventListener("scroll", update);
    return () => {
      cancelAnimationFrame(frame);
      view.removeEventListener("resize", update);
      view.removeEventListener("scroll", update);
    };
  }, [active, body]);
}
