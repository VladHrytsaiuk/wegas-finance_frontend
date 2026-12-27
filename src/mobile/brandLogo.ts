// Готові логотипи з public/brands за назвою бренду. Збіг лише точний (без лапок,
// розділових знаків і регістру): схожа назва не має отримати чужий логотип.
// «Сенс» без уточнення не вписуємо: так само називають Sense Bank.

const BRANDS: Record<string, string[]> = {
  diya: ["Дія", "Diia"],
  claude: ["Claude", "Anthropic", "Claude.ai", "Клод", "Антропік", "Anthropic (Claude)"],
  // Книгарні й видавництва
  yakaboo: ["Yakaboo", "Yakaboo.ua", "Якабу"],
  vivat: ["Vivat", "Книгарня Vivat", "Віват"],
  sens: ["Sens", "Книгарня Sens", "Книгарня Сенс", "Сенс книгарня"],
  readeat: ["Readeat", "Книгарня Readeat", "Рідіт"],
  ksd: ["КСД", "KSD", "Книжковий клуб", "Клуб сімейного дозвілля", "Книжковий клуб «Клуб сімейного дозвілля»"],
  bukva: ["Буква", "Bukva", "Bukva.ua", "Книгарня Буква"],
  akvarel: ["Акварель", "Akvarel"],
  knigoland: ["Книголенд", "Knigoland", "Knigoland.com.ua"],
  stary_lev: ["Старий Лев", "Книгарня Старого Лева", "Видавництво Старого Лева", "Starylev", "Stary Lev"],
  knygarnia_ye: ["Книгарня Є", "Книгарня «Є»", "Knygarnia Ye", "Book-ye"],
  // Авіа й автобуси
  ryanair: ["Ryanair", "Раянейр"],
  wizz_air: ["Wizz Air", "Wizz", "Wizzair"],
  turkish_airlines: ["Turkish Airlines", "Turkish Airline"],
  flixbus: ["FlixBus", "Flix", "Фліксбус"],
  autolux: ["Автолюкс", "Autolux", "Autolux.ua"],
  pavluks_trans: ["Павлюкс-Транс", "Павлюкс Транс", "Pavluks-Trans", "Pavlukstrans"],
  like_bus: ["Like Bus", "Likebus", "Лайк Бус"],
  klr_bus: ["KLR Bus", "KLRbus", "KLR"],
  // Брокери й криптобіржі
  inzhur: ["Inzhur", "Інжур"],
  icu: ["ICU"],
  freedom24: ["Freedom24", "Freedom 24"],
  interactive_brokers: ["Interactive Brokers", "IBKR"],
  binance: ["Binance", "Бінанс"],
  bybit: ["Bybit", "Байбіт"],
  whitebit: ["WhiteBIT", "Вайтбіт"],
};

const keyOf = (name: string) => name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

const BY_NAME = new Map(Object.entries(BRANDS).flatMap(([file, names]) => names.map((name) => [keyOf(name), `${file}.svg`] as const)));

/** Файл готового логотипа або null. */
export const brandLogo = (name?: string | null): string | null => BY_NAME.get(keyOf(name ?? "")) ?? null;
