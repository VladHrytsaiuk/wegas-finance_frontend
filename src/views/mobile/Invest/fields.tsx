import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import { HiChevronUpDown } from "react-icons/hi2";
import { addYears, format } from "date-fns";
import styled from "styled-components";

import { desk } from "../../../desktop/pane";
import { RowInput, TextAction } from "../../../mobile/ui/Field";
import { Row } from "../../../mobile/ui/Group";
import { numberField } from "../../../mobile/numberField";

// Поля форм інвестицій: рядок «назва — значення» й вибір із короткого списку.

const Box = styled.span`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  width: 100%;
`;

const Select = styled.select`
  flex-shrink: 0;
  max-width: 100%;
  min-height: 32px;
  margin: 0;
  padding: 0 22px 0 8px;
  border: none;
  border-radius: 9px;
  background: transparent;
  appearance: none;
  -webkit-appearance: none;
  font: inherit;
  font-size: 16px;
  color: var(--m-accent);
  text-align: right;
  text-align-last: right;
  text-overflow: ellipsis;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--m-accent);
  }

  option {
    color: var(--m-label);
    background: var(--m-bg);
  }

  ${desk} {
    font-size: 15px;
  }
`;

const SelectBox = styled.span`
  position: relative;
  display: inline-flex;
  align-items: center;
  min-width: 0;
  max-width: 100%;

  svg {
    position: absolute;
    right: 3px;
    color: var(--m-accent);
    pointer-events: none;
  }
`;

export interface Option {
  value: string;
  label: string;
}

/** Рідний список телефона: для коротких переліків він зручніший за окрему панель. */
export function Picklist({ label, value, options, onChange }: { label: string; value: string; options: Option[]; onChange: (value: string) => void }) {
  return (
    <SelectBox>
      <Select aria-label={label} name={label} value={value} onChange={(e) => onChange(e.target.value)}>
        {!options.some((o) => o.value === value) && <option value={value}>{value || "Оберіть"}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>
      <HiChevronUpDown size={16} aria-hidden="true" />
    </SelectBox>
  );
}

export const PickRow = ({ title, ...rest }: { title: string; value: string; options: Option[]; onChange: (value: string) => void }) => (
  <Row title={title} trailing={<Picklist label={title} {...rest} />} />
);

type FieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "title"> & {
  title: string;
  value: string;
  onChange: (value: string) => void;
  /** Поруч із полем: валюта, одиниця. */
  after?: ReactNode;
  hint?: ReactNode;
  /** Число: пробіли між тисячами ставимо самі. */
  digits?: boolean;
};

export function FieldRow({ title, value, onChange, after, hint, digits, ...rest }: FieldProps) {
  const id = useId();
  return (
    <Row
      title={<label htmlFor={id}>{title}</label>}
      subtitle={hint}
      wrapSubtitle
      trailing={
        <Box>
          <RowInput id={id} name={rest.name ?? title} {...(digits ? numberField(value, onChange) : { value, onChange: (e) => onChange(e.target.value) })} autoComplete="off" {...rest} />
          {after}
        </Box>
      }
    />
  );
}

const Unit = styled.span`
  flex-shrink: 0;
  color: var(--m-label-2);
`;

/** Число: лише цифри й кома. */
export const NumberRow = ({ unit, ...rest }: FieldProps & { unit?: string }) => (
  <FieldRow
    type="text"
    inputMode="decimal"
    placeholder="0"
    digits
    after={unit ? <Unit>{unit}</Unit> : undefined}
    {...rest}
  />
);

/** Порожнє поле дати в Safari показує сьогоднішній день, наче його вже вибрали.
 *  Тож доки дати немає, замість поля стоїть «Вказати»; years — з чого почати вибір. */
export function DateRow({ years, ...props }: Omit<FieldProps, "type"> & { years?: number }) {
  if (years === undefined || props.value) return <FieldRow type="date" {...props} />;
  return (
    <Row title={props.title} subtitle={props.hint} wrapSubtitle trailing={<TextAction onClick={() => props.onChange(format(addYears(new Date(), years), "yyyy-MM-dd"))}>Вказати</TextAction>} />
  );
}

export const FormError = styled.p`
  margin: 0;
  font-size: 14px;
  line-height: 1.4;
  color: var(--m-danger);
`;

const CURRENCIES = ["UAH", "USD", "EUR", "GBP", "PLN", "CHF"];
/** Валюти для вибору; незвичну, що вже стоїть, теж показуємо. */
const currencyOptions = (current?: string): Option[] =>
  [...CURRENCIES, ...(current && !CURRENCIES.includes(current) ? [current] : [])].map((value) => ({ value, label: value }));

export const CurrencyPick = ({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) => (
  <Picklist label={label} value={value} onChange={onChange} options={currencyOptions(value)} />
);
