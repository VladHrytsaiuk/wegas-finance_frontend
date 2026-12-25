import { useCallback, useEffect, useRef } from "react";

/** Запит системі живе на сервері 5 хвилин; беремо новий трохи раніше. */
const FRESH = 4 * 60_000;

/**
 * Запит для Face ID, узятий із сервера наперед. Safari показує віконце лише просто
 * в момент дотику: якщо спершу чекати на мережу, дотик «згорає» і вхід мовчки падає.
 */
export function usePrepared<T>(load: () => Promise<T>, enabled: boolean) {
  const ready = useRef<{ at: number; value: T } | null>(null);
  const loader = useRef(load);
  useEffect(() => {
    loader.current = load;
  });

  const prepare = useCallback(async () => {
    try {
      ready.current = { at: Date.now(), value: await loader.current() };
    } catch {
      // Спробуємо ще раз під час дотику — там і покажемо причину.
      ready.current = null;
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    void prepare();
    const refresh = () => {
      const old = !ready.current || Date.now() - ready.current.at > FRESH;
      if (document.visibilityState === "visible" && old) void prepare();
    };
    const timer = setInterval(refresh, 30_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [enabled, prepare]);

  /** Кожен запит одноразовий. */
  const take = useCallback((): T | Promise<T> => {
    const held = ready.current;
    ready.current = null;
    return held && Date.now() - held.at < FRESH + 30_000 ? held.value : loader.current();
  }, []);

  return { take, prepare };
}
