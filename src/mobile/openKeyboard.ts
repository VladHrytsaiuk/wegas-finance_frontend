/**
 * iPhone показує клавіатуру, лише якщо поле отримало фокус у самому дотику, а
 * панель зʼявляється трохи пізніше. Тож у дотику фокусуємо тимчасове поле:
 * клавіатура вже виїжджає, і справжнє поле просто переймає фокус.
 */
export function openKeyboard() {
  const field = document.createElement("input");
  field.inputMode = "decimal";
  field.tabIndex = -1;
  field.setAttribute("aria-hidden", "true");
  // 16px: із меншим шрифтом iPhone наближає сторінку.
  field.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;padding:0;border:0;opacity:0;font-size:16px";
  document.body.append(field);
  field.focus({ preventScroll: true });
  // Поля вже немає — і панель, закриваючись, не поверне на нього фокус із клавіатурою.
  window.setTimeout(() => field.remove(), 1000);
}
