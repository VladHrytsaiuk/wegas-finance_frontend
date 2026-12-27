import type { HasykPose } from "../../../mobile/ui/Hasyk";

// Усі репліки Гасика в одному місці: про що, де це на екрані й у якому розділі.

export interface TourStep {
  pose: HasykPose;
  title: string;
  text: string;
  /** Розділ, який тур відкриє сам. */
  path?: string;
  /** Що підсвітити; без цього репліка стоїть посередині. */
  target?: string;
  /** Репліка, якщо такого блоку зараз немає. */
  fallback?: string;
}

/** Видимий елемент за селектором: прихований чи ще порожній не рахується. */
export const findTarget = (selector: string) =>
  Array.from(document.querySelectorAll<HTMLElement>(selector)).find((el) => el.getClientRects().length > 0 && el.offsetHeight > 0);

const part = (name: string) => `[data-tour="${name}"]`;
const nav = (href: string) => `[data-m-tabbar] a[href="${href}"]`;
const DESK_ADD = 'button[aria-keyshortcuts="N"]';

export function mainTour(isChild: boolean, isMobile: boolean): TourStep[] {
  const add = isMobile ? '[data-m-tabbar] button[aria-label="Додати"]' : DESK_ADD;
  const hello: TourStep = {
    path: "/dashboard",
    pose: "privit",
    title: "Привіт, я Гасик",
    text: isChild ? "Покажу, де тут твої гроші й мрії. Це швидко." : "Покажу, де тут що. Це займе хвилину.",
  };
  const last: TourStep = {
    path: "/dashboard",
    target: part("steps"),
    pose: "uspikh",
    title: "Почнімо з цього",
    text: isChild ? "Зроби ці справи, і все стане зрозуміло. Я відмічатиму сам." : "Чотири справи, щоб застосунок став корисним. Я відмічатиму їх сам.",
    fallback: "Це все. Якщо знову знадоблюсь, покличте мене з «Налаштувань».",
  };
  const balance: TourStep = {
    path: "/dashboard",
    target: part("balance"),
    pose: "moneta",
    title: isChild ? "Твої гроші" : "Скільки є",
    text: isChild ? "Тут видно, скільки в тебе є. Торкнись суми — покажу, де вони лежать." : "Усі гроші на рахунках. Дотик по сумі покаже, де вони лежать, а око сховає суми.",
  };
  const plus: TourStep = {
    path: "/dashboard",
    target: add,
    pose: "pokazuie",
    title: "Записати операцію",
    text: isMobile ? "Витрата, дохід, переказ, борг чи фото чека — все починається з «+»." : "Витрата, дохід, переказ чи борг — ця кнопка або клавіша N.",
  };

  if (isChild) {
    return [
      hello,
      balance,
      plus,
      {
        path: isMobile ? "/more" : "/dashboard",
        target: isMobile ? nav("/goals") + ', a[href="/goals"]' : nav("/goals"),
        pose: "tsil",
        title: "Мрії",
        text: "Зроби з мрії ціль і дивись, як вона наближається.",
      },
      {
        path: isMobile ? "/more" : "/dashboard",
        target: isMobile ? 'a[href="/wishlist"]' : nav("/wishlist"),
        pose: "vidkladaiemo",
        title: "Бажання",
        text: "Сюди записуй те, що хотілося б отримати.",
      },
      last,
    ];
  }

  const operations: TourStep = {
    path: "/transactions",
    target: '#main input[type="search"]',
    pose: "poshuk",
    title: "Операції",
    text: "Усі записи родини. Тут пошук, поруч фільтри — знайдеться будь-яка покупка.",
  };
  const accounts: TourStep = {
    path: "/accounts",
    target: '#main button[aria-label="Додати рахунок"]',
    pose: "pokazuie",
    title: "Рахунки",
    text: "Картки, готівка, заощадження. Новий рахунок додається цією кнопкою.",
  };

  if (isMobile) {
    return [
      hello,
      balance,
      plus,
      operations,
      accounts,
      {
        path: "/more",
        target: part("more-0"),
        pose: "statystyka",
        title: "Куди йдуть гроші",
        text: "Статистика, ліміти бюджету, регулярні платежі й шаблони для частих покупок.",
      },
      { path: "/more", target: part("more-1"), pose: "pokupky", title: "Для всієї сімʼї", text: "Спільні цілі, борги, списки покупок і вішліст." },
      { path: "/more", target: part("more-2"), pose: "komunalka", title: "Дім", text: "Майно й гарантії, комуналка та нагадування, щоб нічого не прострочити." },
      {
        path: "/more",
        target: part("space"),
        pose: "investytsii",
        title: "Простір інвестицій",
        text: "Перемикач веде до інвестицій. Познайомлю з ними, коли зайдете.",
        fallback: "Є ще простір інвестицій. Познайомлю з ним, коли зайдете.",
      },
      {
        path: "/more",
        target: '#main a[href="/settings"]',
        pose: "bank",
        title: "Підключення",
        text: "У налаштуваннях — Monobank і Telegram, щоб операції й чеки приходили самі.",
      },
      last,
    ];
  }

  return [
    hello,
    balance,
    plus,
    operations,
    {
      path: "/inbox",
      target: nav("/inbox"),
      pose: "telegram",
      title: "Чеки",
      text: "Фото й файли чеків чекають тут на перевірку. Їх можна кидати й боту в Telegram.",
    },
    accounts,
    { path: "/statistics", target: nav("/statistics"), pose: "statystyka", title: "Статистика", text: "Куди пішли гроші: за категоріями, місяцями й людьми." },
    { path: "/budgets", target: nav("/budgets"), pose: "biudzhet", title: "Бюджети", text: "Ліміт на категорію — і я покажу, скільки ще лишилось." },
    { path: "/dashboard", target: part("menu-finance-1"), pose: "pokupky", title: "Для всієї сімʼї", text: "Борги, спільні цілі, списки покупок і вішліст." },
    { path: "/dashboard", target: part("menu-finance-2"), pose: "komunalka", title: "Дім", text: "Комуналка, майно з гарантіями та нагадування." },
    {
      path: "/dashboard",
      target: part("space"),
      pose: "investytsii",
      title: "Простір інвестицій",
      text: "Перемикач веде до інвестицій. Познайомлю з ними, коли зайдете.",
      fallback: "Є ще простір інвестицій. Познайомлю з ним, коли зайдете.",
    },
    { path: "/dashboard", target: nav("/settings"), pose: "bank", title: "Підключення", text: "У налаштуваннях — Monobank і Telegram, щоб операції й чеки приходили самі." },
    last,
  ];
}

export function investTour(isMobile: boolean): TourStep[] {
  const home = "/investments/dashboard";
  const more = isMobile ? "/investments/more" : home;
  const row = (href: string) => (isMobile ? `#main a[href="${href}"]` : nav(href));
  return [
    {
      path: home,
      pose: "investytsii-vitaiemo",
      title: "Вітаємо у просторі інвестицій",
      text: "Тут окремо від щоденних грошей, і бачите це тільки ви.",
    },
    {
      path: home,
      target: `${part("invest-start")}, ${part("invest-value")}`,
      pose: "tsil",
      title: "З чого почати",
      text: "Тут видно, що вже зроблено і скільки все коштує. Почніть з того, що вже маєте.",
    },
    {
      path: home,
      target: isMobile ? '[data-m-tabbar] button[aria-label="Нова операція"]' : DESK_ADD,
      pose: "zavantazhennia",
      title: "Додати операцію",
      text: "Купівлю чи продаж — вручну або файлом від брокера.",
    },
    {
      path: "/investments/portfolio",
      target: nav("/investments/portfolio"),
      pose: "moneta",
      title: "Портфель",
      text: "Облігації, депозити, акції, крипта, валюта й метали — кожен актив окремо.",
    },
    { path: more, target: row("/investments/sources"), pose: "vypyska", title: "Імпорт", text: "Підключення бірж і гаманців та завантажені звіти." },
    { path: more, target: row("/investments/payouts"), pose: "kava", title: "Виплати", text: "Календар купонів, відсотків і погашень." },
    { path: more, target: row("/investments/taxes"), pose: "statystyka", title: "Податки", text: "Порахую й підготую чернетку для декларації." },
    { path: more, target: part("space"), pose: "pokazuie", title: "Назад до бюджету", text: "Цим самим перемикачем." },
  ];
}

export function overviewTour(isChild: boolean): TourStep[] {
  return [
    {
      target: part("balance"),
      pose: "moneta",
      title: "Скільки є",
      text: "Головна сума — всі гроші на рахунках. Дотик по ній покаже, де саме вони.",
    },
    {
      target: part("month"),
      pose: "statystyka",
      title: "Скільки пішло",
      text: isChild ? "Витрати й доходи за останні 30 днів." : "Витрати й доходи за останні 30 днів та порівняння з попередніми 30.",
    },
    { target: part("attention"), pose: "cheky", title: "Що потребує уваги", text: "Чеки на розбір, строки, борги й комуналка." },
    { target: part("recent"), pose: "poshuk", title: "Останні операції", text: "Дотик по запису відкриє його — виправити чи видалити." },
  ];
}
