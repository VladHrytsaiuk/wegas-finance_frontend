import React, { forwardRef } from "react";
import styled, { css } from "styled-components";

// 1. Описуємо варіанти стилів (кольори)
const variations = {
  primary: css`
    background: var(--color-brand-600);
    color: white;

    &:hover:not(:disabled) {
      background: color-mix(in srgb, var(--color-brand-600) 88%, #000);
    }
  `,
  secondary: css`
    background-color: var(--color-bg-surface);
    color: var(--color-text-main);
    border: 1px solid var(--color-border);
    box-shadow: none;

    &:hover:not(:disabled) {
      background-color: var(--color-bg-page);
      border-color: var(--color-text-light);
      box-shadow: none;
    }
  `,
  soft: css`
    background-color: var(--color-brand-50);
    color: var(--color-brand-700);
    border: none;

    &:hover:not(:disabled) {
      background-color: var(--color-brand-100);
      color: var(--color-brand-700);
    }
  `,
  danger: css`
    background-color: #c4281c;
    color: white;

    &:hover:not(:disabled) {
      background-color: #a81f15;
    }
  `,
};

// 2. Описуємо варіанти розмірів
const sizes = {
  small: css`
    font-size: 0.8125rem;
    padding: 0 0.75rem;
    height: 32px;
    font-weight: 600;

    & svg {
      width: 13px !important;
      height: 13px !important;
    }
  `,

  medium: css`
    font-size: 0.875rem;
    padding: 0 0.875rem;
    height: 36px;
    font-weight: 600;
  `,
  large: css`
    font-size: 1.1rem;
    padding: 1rem 1.6rem;
    font-weight: 600;
  `,
};

// 3. Інтерфейс для стилів (тільки те, що впливає на CSS)
interface StyleProps {
  $variation?: keyof typeof variations;
  $size?: keyof typeof sizes;
  $active?: boolean;
}

// 4. Основний стилізований елемент (Internal)
const StyledButton = styled.button<StyleProps>`
  display: inline-flex;
  justify-content: center;
  align-items: center;
  gap: 0.375rem;
  /* Не залишаємо браузерний border кнопки (він виглядав як темна обводка
     у primary/danger кнопок, де свій border не заданий). */
  border: 0;
  appearance: none;
  border-radius: 8px; /* Трохи округліше */
  cursor: pointer;

  box-shadow: none;
  transition: background-color 0.15s, border-color 0.15s;
  white-space: nowrap;

  /* Вставляємо стилі залежно від пропсів */
  ${(props) => sizes[props.$size || "medium"]}
  ${(props) => variations[props.$variation || "primary"]}

  /* Ефекти натискання та ховеру */
  &:hover:not(:disabled) {
    box-shadow: none;
  }

  &:disabled {
    opacity: 0.55;
    cursor: not-allowed;
    transform: none;
    box-shadow: none;
  }

  /* Стиль для іконки всередині кнопки */
  & svg {
    width: 1.2em;
    height: 1.2em;
    flex-shrink: 0; /* Щоб іконку не сплющувало */

    width: 17px;
    height: 17px;
  
  }

  /* Контейнер для іконки */
  & > span {
    display: flex;
    align-items: center;
    justify-content: center;
  }
`;

// 5. Інтерфейс компонента (розширює стандартні атрибути кнопки)
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variation?: keyof typeof variations;
  size?: keyof typeof sizes;
  active?: boolean;
  icon?: React.ReactNode; // ✅ ДОДАНО: іконка
}

// 6. Експортований React-компонент
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      children,
      icon,
      variation = "primary",
      size = "medium",
      active,
      type = "button",
      ...props
    },
    ref
  ) => {
    return (
      <StyledButton
        $variation={variation}
        $size={size}
        $active={active}
        type={type}
        ref={ref}
        {...props}
      >
        {/* Якщо іконка передана — рендеримо її */}
        {icon && <span>{icon}</span>}
        {children}
      </StyledButton>
    );
  }
);

Button.displayName = "Button";
