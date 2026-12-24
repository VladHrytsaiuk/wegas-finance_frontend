import styled from "styled-components";

import { desk } from "../../desktop/pane";

// Поле в рядку списку (значення справа) і перемикач як у налаштуваннях iOS.

export const RowInput = styled.input.attrs<{ $align?: "left" | "right" }>((p) => ({
  autoComplete: p.autoComplete ?? "off",
  name: p.name ?? p.id,
}))<{ $align?: "left" | "right" }>`
  flex: 1;
  width: 100%;
  min-width: 0;
  border: none;
  background: none;
  outline: none;
  font: inherit;
  font-size: 16px;
  color: var(--m-label);
  text-align: ${(p) => p.$align ?? "right"};

  &::placeholder {
    color: var(--m-placeholder);
  }

  ${desk} {
    font-size: 15px;
  }
`;

const Track = styled.button<{ $on: boolean }>`
  position: relative;
  flex-shrink: 0;
  width: 51px;
  height: 31px;
  padding: 0;
  border: none;
  border-radius: 16px;
  background: ${(p) => (p.$on ? "var(--m-accent)" : "var(--m-switch-off)")};
  transition: background 0.2s;
  cursor: pointer;

  &::before {
    content: "";
    position: absolute;
    inset: -7px 0;
  }

  &:disabled {
    opacity: 0.5;
    cursor: default;
  }

  &::after {
    content: "";
    position: absolute;
    top: 2px;
    left: 2px;
    transform: translateX(${(p) => (p.$on ? "20px" : "0")});
    width: 27px;
    height: 27px;
    border-radius: 50%;
    background: #fff;
    box-shadow: 0 1px 3px rgba(12, 20, 16, 0.25);
    transition: transform 0.2s;
  }

  ${desk} {
    width: 42px;
    height: 26px;

    &::after {
      width: 22px;
      height: 22px;
      transform: translateX(${(p) => (p.$on ? "16px" : "0")});
    }
  }
`;

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
}

export function Switch({ checked, onChange, label, disabled }: SwitchProps) {
  return (
    <Track
      type="button"
      tabIndex={0}
      role="switch"
      aria-checked={checked}
      aria-label={label}
      $on={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
    />
  );
}

/** Пояснення під групою рядків («footer» у налаштуваннях iOS). */
export const Footnote = styled.p`
  margin: 8px 0 0;
  font-size: 14px;
  line-height: 1.45;
  text-wrap: pretty;
  color: var(--m-label-2);

  ${desk} {
    font-size: 13px;
  }
`;

/** Невелика дія акцентним кольором біля заголовка розділу («А–Я», «Змінити»). */
export const TextAction = styled.button.attrs({ type: "button" })`
  min-height: 44px;
  margin: -12px 0;
  padding: 0;
  border: none;
  background: none;
  font: inherit;
  font-size: 15px;
  color: var(--m-accent);
  cursor: pointer;
`;
