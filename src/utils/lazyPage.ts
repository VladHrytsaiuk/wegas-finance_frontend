import { createElement, lazy, useState, type ComponentType } from "react";

const RELOADED_AT = "app-reloaded-at";

/**
 * Після оновлення сайту відкрита стара версія просить файли, яких уже немає:
 * допомагає перезавантаження. Не частіше разу на 30 секунд, щоб без мережі
 * сторінка не перезавантажувалась по колу. Повертає false, якщо вже пробували.
 */
export function reloadForNewVersion() {
  try {
    if (Date.now() - Number(sessionStorage.getItem(RELOADED_AT) ?? 0) < 30_000) return false;
    sessionStorage.setItem(RELOADED_AT, String(Date.now()));
  } catch {
    return false;
  }
  window.location.reload();
  return true;
}

/**
 * Safari памʼятає файл, який не завантажився через обрив, навіть після
 * перезавантаження сторінки. Оживляє його лише запит повз кеш.
 */
const broken = new Set<string>();
document.addEventListener(
  "error",
  (e) => {
    if (e.target instanceof HTMLLinkElement && e.target.rel === "modulepreload") broken.add(e.target.href);
  },
  true,
);
const refetchBroken = async () => {
  // Подія про невдалий файл може прийти щойно після відмови самого import().
  await new Promise((resolve) => setTimeout(resolve));
  const urls = [...broken];
  broken.clear();
  await Promise.allSettled(urls.map((url) => fetch(url, { cache: "reload" })));
};

/**
 * Збережений на пристрої файл відкривається миттєво. Якщо відповіді немає так довго,
 * копія зависла. Без копії файл іде мережею, і повільній мережі даємо більше часу.
 */
const STUCK_COPY = 8_000;
const STUCK_NETWORK = 30_000;
const orStuck = <T,>(loading: Promise<T>) =>
  Promise.race([
    loading,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error("Screen file is stuck")), navigator.serviceWorker?.controller ? STUCK_COPY : STUCK_NETWORK),
    ),
  ]);

type Loader<P> = () => Promise<{ default: ComponentType<P> }>;

/**
 * Екран окремим файлом, який можна завантажити заздалегідь.
 *
 * Звичайний lazy() навіть для вже завантаженого файлу показує заглушку, а React
 * тримає її щонайменше 300 мс. Завантажений екран тут малюється одразу.
 */
export function lazyPage<P extends object = object>(load: Loader<P>) {
  let ready: ComponentType<P> | null = null;
  let pending: ReturnType<Loader<P>> | null = null;

  const preload = () => {
    pending ??= load().then(
      (module) => {
        ready = module.default;
        return module;
      },
      (error) => {
        pending = null;
        throw error;
      },
    );
    return pending;
  };
  // Завантаження наперед могло обірватись тихо. Коли екран справді потрібен,
  // пробуємо ще раз і лише тоді перезавантажуємо сторінку.
  const Lazy = lazy(() =>
    orStuck(preload())
      .catch(() => refetchBroken().then(() => orStuck(preload())))
      .catch(async (error) => {
        if (reloadForNewVersion()) return new Promise<never>(() => {});
        // Перезавантаження не допомогло: файл зіпсований у збереженій копії.
        if (navigator.serviceWorker?.controller && (await window.repairApp?.())) return new Promise<never>(() => {});
        throw error;
      }),
  ) as unknown as ComponentType<P>;

  // Вибір робимо раз на появу екрана: заміна компонента на льоту скинула б його стан.
  function Page(props: P) {
    const [Screen] = useState<ComponentType<P>>(() => ready ?? Lazy);
    return createElement(Screen, props);
  }
  return Object.assign(Page, { preload });
}
