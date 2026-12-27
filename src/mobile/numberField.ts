import type { ChangeEvent } from "react";

// Поле для суми чи іншого числа: пробіли між тисячами зʼявляються, поки пишеш,
// а курсор лишається біля тієї самої цифри. Нагору йде число без пробілів.

type Kind = "decimal" | "signed" | "whole";

const EXTRA: Record<Kind, RegExp> = { decimal: /[^\d.,]/g, signed: /[^\d.,-]/g, whole: /\D/g };

/** «600000,5» → «600 000,5». */
export function groupDigits(value: string) {
  const clean = value.replace(/\s/g, "");
  const point = clean.search(/[.,]/);
  const whole = point < 0 ? clean : clean.slice(0, point);
  return whole.replace(/\B(?=(\d{3})+$)/g, " ") + clean.slice(whole.length);
}

export function numberField(value: string, onChange: (value: string) => void, kind: Kind = "decimal") {
  return {
    value: groupDigits(value),
    onChange: (e: ChangeEvent<HTMLInputElement>) => {
      const input = e.target;
      const extra = EXTRA[kind];
      const caret = input.selectionStart ?? input.value.length;
      let before = input.value.slice(0, caret).replace(extra, "");
      const after = input.value.slice(caret).replace(extra, "");
      // Стерли сам пробіл: людина хотіла стерти цифру перед ним.
      if ((e.nativeEvent as InputEvent).inputType === "deleteContentBackward" && before + after === value.replace(/\s/g, "")) before = before.slice(0, -1);
      const next = before + after;
      const text = groupDigits(next);
      let at = 0;
      for (let left = before.length; left > 0 && at < text.length; at++) if (text[at] !== " ") left--;
      input.value = text;
      if (document.activeElement === input) input.setSelectionRange(at, at);
      onChange(next);
    },
  };
}
