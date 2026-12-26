import { avatarOf } from "../../../mobile/ui/avatarKeys";
import type { Slide } from "./Slides";

// Усі тексти привітань Гасика в одному місці.

export function welcomeSlides(user: { avatar_url?: string; role_id?: string } | undefined, isChild: boolean, isMobile: boolean): Slide[] {
  const hello: Slide = {
    pose: "privit",
    title: "Привіт, я Гасик",
    text: "Допоможу вашій родині знати, де гроші, що куплено і про що не забути.",
  };
  if (isChild) {
    const avatar = avatarOf(user?.avatar_url, user?.role_id);
    return [
      { ...hello, text: "Допоможу знати, де твої гроші й скільки лишилось до мрії." },
      {
        pose: avatar === "syn" || avatar === "donka" ? avatar : "moneta",
        title: "Це твоя скарбничка",
        text: "Тут твої гроші, цілі, покупки й бажання.",
      },
      { pose: "vidkladaiemo", title: "Мрія є?", text: "Зроби з неї ціль і дивись, як вона наближається." },
    ];
  }
  return [
    hello,
    {
      pose: "rodyna",
      title: "Тут уся сімʼя",
      text: "Дорослі перемикають погляд: Сімʼя, Моє або одна людина. Інвестиції бачить лише їхній власник.",
    },
    {
      pose: "kava",
      title: "Вводити доведеться мало",
      text: "Банк і чеки приходять самі, якщо їх підключити. Готівку записуєте за кілька секунд.",
    },
    {
      pose: "investytsii",
      title: "Є ще простір інвестицій",
      text: `Перемикач «Бюджет / Інвестиції» ${isMobile ? "вгорі розділу «Ще»" : "в меню зліва"}. Познайомлю з ним, коли зайдете.`,
    },
  ];
}

export const INVEST_SLIDES: Slide[] = [
  {
    pose: "investytsii",
    title: "Вітаємо у просторі інвестицій",
    text: "Тут окремо від щоденних грошей: облігації, депозити, акції, крипта, валюта й метали. Ваші інвестиції бачите тільки ви.",
  },
  {
    pose: "zavantazhennia",
    title: "Додайте те, що вже маєте",
    text: "Внесіть операцію вручну або завантажте файл чи звіт брокера.",
  },
  {
    pose: "statystyka",
    title: "Решту порахую я",
    text: "Дохідність у гривні й доларі, календар виплат і чернетку податків.",
  },
];
