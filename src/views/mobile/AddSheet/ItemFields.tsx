import { useRef, useState, type ReactNode, type RefObject } from "react";
import { HiMinus, HiPlus } from "react-icons/hi2";
import styled, { css } from "styled-components";

import type { Category } from "../../../types";
import { formatMoney } from "../../../utils/helpers";
import { categoryLabel } from "../../../mobile/categoryLabel";
import { numberField } from "../../../mobile/numberField";
import { Row } from "../../../mobile/ui/Group";
import { suggestKnown, type KnownItem } from "./items";

// Поля одного товару: ті самі для нового і для того, який виправляють у списку.

export const FieldInput = styled.input`
  flex: 1;
  width: 100%;
  min-width: 0;
  border: none;
  background: none;
  outline: none;
  font: inherit;
  font-size: 16px;
  color: var(--m-label);
  text-align: right;

  &::placeholder {
    color: var(--m-placeholder);
  }
`;

const NameInput = styled(FieldInput)`
  text-align: left;
`;

const Stepper = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
  border-radius: 9px;
  background: var(--m-fill);
`;

const StepButton = styled.button`
  display: grid;
  place-items: center;
  width: 40px;
  height: 32px;
  border: none;
  background: none;
  color: var(--m-label);
  cursor: pointer;

  &:disabled {
    color: var(--m-label-3);
  }
`;

const StepValue = styled.input`
  width: 36px;
  border: none;
  background: none;
  outline: none;
  font: inherit;
  font-size: 16px;
  font-variant-numeric: tabular-nums;
  text-align: center;
  color: var(--m-label);
`;

// Підказки з минулих чеків — рядок чипів, як QuickType над клавіатурою.
const Suggestions = styled.div`
  display: flex;
  gap: 8px;
  padding: 4px var(--row-x, 16px) 12px;
  overflow-x: auto;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }
`;

const Suggestion = styled.button`
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  max-width: 220px;
  padding: 6px 12px;
  border: none;
  border-radius: 12px;
  background: var(--m-field);
  font: inherit;
  text-align: left;
  cursor: pointer;

  strong {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 15px;
    font-weight: 500;
    color: var(--m-label);
  }

  span {
    font-size: 12px;
    color: var(--m-label-2);
  }
`;

const wide = css`
  width: 100%;
  height: 48px;
  border: none;
  background: none;
  font: inherit;
  font-size: 16px;
  font-weight: 600;
  cursor: pointer;
`;

export const AddButton = styled.button`
  ${wide}
  color: var(--m-accent);

  &:disabled {
    color: var(--m-label-3);
  }
`;

export const RemoveButton = styled.button`
  ${wide}
  color: var(--m-danger);
`;

interface ItemFieldsProps {
  name: string;
  onName: (value: string) => void;
  quantity: number;
  onQuantity: (value: number) => void;
  price: string;
  onPrice: (value: string) => void;
  known: KnownItem[];
  onSuggestion: (item: KnownItem) => void;
  categories: Category[];
  currency: string;
  language: string;
  /** Enter, коли товар уже можна записати; інакше фокус іде на ціну. */
  onEnter: () => void;
  ready: boolean;
  nameInput?: RefObject<HTMLInputElement | null>;
  /** Категорія стоїть між назвою і кількістю. */
  children?: ReactNode;
}

export function ItemFields({
  name,
  onName,
  quantity,
  onQuantity,
  price,
  onPrice,
  known,
  onSuggestion,
  categories,
  currency,
  language,
  onEnter,
  ready,
  nameInput,
  children,
}: ItemFieldsProps) {
  const priceInput = useRef<HTMLInputElement>(null);
  const [typing, setTyping] = useState(false);
  const suggestions = typing ? suggestKnown(known, name) : [];

  return (
    <>
      <Row
        title={
          <NameInput
            ref={nameInput}
            type="text"
            aria-label="Назва товару"
            placeholder="Назва"
            autoComplete="off"
            value={name}
            onChange={(e) => {
              setTyping(true);
              onName(e.target.value);
            }}
            onBlur={() => setTimeout(() => setTyping(false), 150)}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              if (ready) onEnter();
              else priceInput.current?.focus();
            }}
            enterKeyHint="next"
          />
        }
      />
      {suggestions.length > 0 && (
        <Suggestions role="group" aria-label="Раніше купували">
          {suggestions.map((s) => (
            <Suggestion
              key={s.name}
              type="button"
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => {
                setTyping(false);
                onSuggestion(s);
              }}
            >
              <strong>{s.name}</strong>
              <span>
                {[s.price ? formatMoney(s.price, currency, language) : "", categoryLabel(categories, s.categoryId)]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </Suggestion>
          ))}
        </Suggestions>
      )}
      {children}
      <Row
        title="Кількість"
        trailing={
          <Stepper>
            <StepButton
              type="button"
              tabIndex={-1}
              aria-label="Менше"
              disabled={quantity <= 1}
              onClick={() => onQuantity(Math.max(1, quantity - 1))}
            >
              <HiMinus size={18} aria-hidden="true" />
            </StepButton>
            <StepValue
              type="text"
              inputMode="numeric"
              aria-label="Кількість"
              value={quantity}
              onFocus={(e) => e.target.select()}
              onKeyDown={(e) => {
                if (e.key === "Enter" && ready) onEnter();
                if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
                e.preventDefault();
                onQuantity(Math.max(1, quantity + (e.key === "ArrowUp" ? 1 : -1)));
              }}
              onChange={(e) => onQuantity(Math.max(1, Number.parseInt(e.target.value.replace(/\D/g, ""), 10) || 1))}
            />
            <StepButton type="button" tabIndex={-1} aria-label="Більше" onClick={() => onQuantity(quantity + 1)}>
              <HiPlus size={18} aria-hidden="true" />
            </StepButton>
          </Stepper>
        }
      />
      <Row
        title={quantity > 1 ? "Ціна за шт." : "Ціна"}
        trailing={
          <FieldInput
            ref={priceInput}
            type="text"
            inputMode="decimal"
            aria-label="Ціна"
            placeholder="0,00"
            {...numberField(price, onPrice)}
            onKeyDown={(e) => e.key === "Enter" && ready && onEnter()}
            enterKeyHint="done"
          />
        }
      />
    </>
  );
}
