/** Розділи даних людини: коди сервера словами. */
export const DATA_KINDS: Record<string, { title: string; note?: string }> = {
  accounts: { title: "Рахунки", note: "Разом з усіма їхніми операціями." },
  transactions: {
    title: "Операції",
    note: "Рахунки лишаться, баланси й борги перерахуються. Операції підключених карток банк завантажить заново сам.",
  },
  receipts: { title: "Чеки", note: "Операції лишаться." },
  goals: { title: "Цілі", note: "Рахунки цілей лишаться." },
  assets: { title: "Активи", note: "Разом із фото й документами. Операції лишаться." },
  utilities: { title: "Лічильники", note: "Разом з показниками, нарахуваннями й оплатами." },
  budgets: { title: "Бюджети" },
  templates: { title: "Шаблони й регулярні платежі" },
  reminders: { title: "Нагадування" },
  shopping: { title: "Списки покупок" },
  wishlist: { title: "Вішліст", note: "І бажання, і групи." },
  tags: { title: "Теги", note: "Операції лишаться без них." },
  investments: { title: "Інвестиції", note: "Разом з підключеннями й податками." },
  trash: { title: "Усе видалене" },
  account: { title: "Рахунок з операціями" },
  account_operations: { title: "Операції рахунку" },
};
