import styled from "styled-components";
import { HiMagnifyingGlass, HiXCircle } from "react-icons/hi2";

import { desk } from "../../desktop/pane";

const Field = styled.label`
  display: flex;
  align-items: center;
  gap: 6px;
  height: 44px;
  padding: 0 0 0 12px;
  border-radius: 12px;
  background: var(--m-field);
  color: var(--m-label-2);

  &:focus-within {
    box-shadow: inset 0 0 0 2px var(--m-accent);
  }

  ${desk} {
    height: 36px;
  }
`;

const Input = styled.input`
  flex: 1;
  min-width: 0;
  border: none;
  background: none;
  outline: none;
  font: inherit;
  /* 16px+ не дає iOS збільшувати сторінку при фокусі */
  font-size: 16px;
  color: var(--m-label);

  &::placeholder {
    color: var(--m-placeholder);
  }

  &::-webkit-search-cancel-button {
    display: none;
  }

  ${desk} {
    font-size: 14px;
  }
`;

const Clear = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: none;
  background: none;
  cursor: pointer;
  color: var(--m-label-3);

  ${desk} {
    width: 36px;
    height: 36px;
  }
`;

interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label: string;
  autoFocus?: boolean;
}

export function SearchField({ value, onChange, placeholder = "Пошук…", label, autoFocus }: SearchFieldProps) {
  return (
    <Field>
      <HiMagnifyingGlass size={17} aria-hidden="true" />
      <Input
        type="search"
        name="q"
        autoFocus={autoFocus}
        autoComplete="off"
        enterKeyHint="search"
        aria-label={label}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {value && (
        <Clear type="button" tabIndex={-1} aria-label="Очистити пошук" onClick={() => onChange("")}>
          <HiXCircle size={18} aria-hidden="true" />
        </Clear>
      )}
    </Field>
  );
}
