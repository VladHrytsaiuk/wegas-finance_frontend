import api from "../../../services/Axios";
import { createGoalApi, getGoalsApi, uploadGoalPhotoApi } from "../../../services/apiGoals";
import { createReminderApi, getRemindersApi } from "../../../services/apiReminders";
import { createShoppingListApi, getShoppingListsApi } from "../../../services/apiShopping";
import { getMeApi } from "../../../services/apiUsers";
import {
  createWishlistGroupApi,
  createWishlistItemApi,
  getWishlistGroupsApi,
  getWishlistItemsApi,
} from "../../../services/apiWishlist";
import { DEFAULT_NOTE_COLOR, DEFAULT_WISHLIST_GROUP_COLOR } from "../../../utils/constants";
import { isLetter, LETTER, LETTER_DAY } from "../Reminders/letter";
import type { GiftAnswers } from "./giftState";

// Кожна частина спершу дивиться, чи її вже немає: після обриву мережі, з іншого
// телефона чи після другого проходження квесту нічого не подвоюється.

export const WISHES = "Бажання 2027";
export const BASKET = "Перший сніданок 2027";
/** Коли суми не назвали: ціль без суми застосунок не вміє, змінити її можна будь-коли. */
const TRIP_DEFAULT = 10_000;

export const tripName = (trip: string) => `Подорож: ${trip}`;

async function claimTrip({ trip, amount }: GiftAnswers, me: string, photo: string) {
  const name = tripName(trip);
  let goal = (await getGoalsApi())?.find((g) => g.user_id === me && g.name === name);
  goal ??= await createGoalApi({
    name,
    description: "З новорічного квесту",
    target_amount: (amount || TRIP_DEFAULT) * 100,
    currency: "UAH",
    date_start: Date.now(),
    date_deadline: null,
    color: "#10b981",
    icon: "HiPaperAirplane",
    external_link: "",
    visibility: "public",
    hidden_from: "",
  });
  if (goal.photo_url) return;
  // Без фото ціль однаково справжня: через нього подарунок не зупиняємо.
  await fetch(photo)
    .then((r) => r.blob())
    .then((blob) => uploadGoalPhotoApi(goal.id, new File([blob], "trip.jpg", { type: "image/jpeg" })))
    .catch(() => undefined);
}

async function claimWishes({ wishes }: GiftAnswers, me: string) {
  let group = (await getWishlistGroupsApi())?.find((g) => g.user_id === me && g.name === WISHES);
  group ??= await createWishlistGroupApi({ name: WISHES, color: DEFAULT_WISHLIST_GROUP_COLOR, icon: "HiGift", visibility: "public", hidden_from: "" });
  const there = new Set(((await getWishlistItemsApi({ group_id: group.id })) ?? []).map((w) => w.name));
  for (const name of new Set(wishes)) {
    if (!there.has(name)) await createWishlistItemApi({ name, group_id: group.id, currency: "UAH", price: 0, priority: 1, visibility: "public" });
  }
}

async function claimBasket({ basket }: GiftAnswers, me: string) {
  let shopping = (await getShoppingListsApi()).find((l) => l.user_id === me && l.title === BASKET);
  shopping ??= await createShoppingListApi({ title: BASKET, color: DEFAULT_NOTE_COLOR, visibility: "public", hidden_from: "" });
  const there = new Set((shopping?.items ?? []).map((i) => i.name));
  for (const name of new Set(basket)) {
    if (!there.has(name)) await api.post(`/shopping-lists/${shopping?.id}/items`, { name });
  }
}

async function claimLetter({ letter }: GiftAnswers) {
  const { items } = await getRemindersApi();
  // Інший текст після повторного квесту — ще один лист: перший не затираємо.
  if (items.some((r) => isLetter(r) && r.note === letter)) return;
  await createReminderApi({ title: LETTER, note: letter, date: LETTER_DAY, repeat: "", lead_days: 0, family: false });
}

export async function claimGift(gift: GiftAnswers, photo: string) {
  const { id } = await getMeApi();
  if (gift.trip) await claimTrip(gift, id, photo);
  if (gift.wishes.length) await claimWishes(gift, id);
  if (gift.basket.length) await claimBasket(gift, id);
  if (gift.letter) await claimLetter(gift);
}
