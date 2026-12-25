import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

// «Назад» повертає туди, де список лишили; новий екран відкривається зверху.

/** Скільки чекати, доки список знову стане достатньо довгим. */
const SETTLE_MS = 3000;

export function useScrollMemory(box: RefObject<HTMLElement | null>) {
  const { key, pathname } = useLocation();
  const type = useNavigationType();
  const places = useRef(new Map<string, number>());
  const current = useRef({ key, pathname });

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const remember = () => places.current.set(current.current.key, el.scrollTop);
    el.addEventListener("scroll", remember, { passive: true });
    return () => el.removeEventListener("scroll", remember);
  }, [box]);

  useLayoutEffect(() => {
    const el = box.current;
    const before = current.current;
    current.current = { key, pathname };
    if (!el || before.key === key) return;
    if (before.pathname === pathname) {
      // Змінився лише фільтр в адресі: екран той самий, місце теж.
      places.current.set(key, el.scrollTop);
      return;
    }
    const place = type === "POP" ? (places.current.get(key) ?? 0) : 0;
    el.scrollTo(0, place);
    if (!place || el.scrollTop >= place - 1) return;

    // Дані ще малюються: стаємо на місце, щойно висоти вистачить. Дотик людини головніший.
    const settle = () => {
      el.scrollTo(0, place);
      if (el.scrollTop >= place - 1) stop();
    };
    const observer = new MutationObserver(settle);
    const timer = window.setTimeout(() => stop(), SETTLE_MS);
    const stop = () => {
      observer.disconnect();
      window.clearTimeout(timer);
      el.removeEventListener("touchstart", stop);
      el.removeEventListener("wheel", stop);
    };
    observer.observe(el, { childList: true, subtree: true });
    el.addEventListener("touchstart", stop, { passive: true });
    el.addEventListener("wheel", stop, { passive: true });
    return stop;
  }, [box, key, pathname, type]);
}
