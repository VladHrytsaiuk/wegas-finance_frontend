// Пошук за назвою так, як люди пишуть: «здоровя» знаходить «Здоров'я», «сільпо» — «SILPO».

const LATIN: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", ґ: "g", д: "d", е: "e", є: "ye", ж: "zh", з: "z", и: "y", і: "i", ї: "yi", й: "y",
  к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch",
  ш: "sh", щ: "shch", ь: "", ю: "yu", я: "ya",
};

const plain = (text: string) => text.toLowerCase().replace(/['’ʼ`´"«»]/g, "").replace(/\s+/g, " ").trim();
const latin = (text: string) => text.replace(/[а-яєіїґ]/g, (letter) => LATIN[letter] ?? letter);

/** Кожне слово запиту є в назві. Порожній запит підходить до всього. */
export function matches(name: string, query: string) {
  const words = plain(query).split(" ").filter(Boolean);
  const text = plain(name);
  // Дві літери латинкою збігаються з чим завгодно.
  return words.every((word) => text.includes(word) || (word.length > 2 && latin(text).includes(latin(word))));
}

/** Назва починається із запиту: такий збіг стоїть першим. */
export const startsWith = (name: string, query: string) => plain(name).startsWith(plain(query));
