import styled from "styled-components";

import { AVATAR_LABELS, avatarOf, avatarsFor, type AvatarKey } from "./avatarKeys";

// Обличчя людини: бобер із родини Гасика, якого вона обрала, інакше літера імені.
// Старші обирають між татом і мамою, діти між хлопчиком і дівчинкою.

const src = (key: AvatarKey) => `/OurBranding/hasyk/avatar-${key}.svg`;

// Малюнок уже круглий, але з прозорим краєм: трохи більший, він закриває тло під літерою.
const Face = styled.img`
  display: block;
  width: 100%;
  height: 100%;
  border-radius: 50%;
  transform: scale(1.05);
`;

interface Person {
  name?: string;
  avatar_url?: string;
  role_id?: string;
}

/** Вміст круглого значка: обличчя або літера. Розмір і тло задає сам значок. */
export function AvatarFace({ person }: { person?: Person | null }) {
  const key = avatarOf(person?.avatar_url, person?.role_id);
  if (key) return <Face src={src(key)} alt="" width={40} height={40} draggable={false} />;
  return <>{(person?.name || "?").trim().charAt(0).toUpperCase()}</>;
}

/** Маленький значок людини для рядка списку. */
export const AvatarBadge = styled.span<{ $size?: number }>`
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: ${(p) => p.$size ?? 30}px;
  height: ${(p) => p.$size ?? 30}px;
  border-radius: 50%;
  font-size: ${(p) => Math.round((p.$size ?? 30) * 0.45)}px;
  font-weight: 600;
  color: var(--m-accent);
  background: var(--m-accent-soft);
`;

const Picker = styled.fieldset`
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: none;

  legend {
    margin-bottom: 6px;
    padding: 0;
    font-size: 15px;
    font-weight: 500;
    color: var(--m-label-2);
  }

  label {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    padding: 5px;
    font-size: 15px;
    color: var(--m-label-2);
    cursor: pointer;
  }

  input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    opacity: 0;
    cursor: pointer;
  }

  img {
    width: 76px;
    height: 76px;
    border-radius: 50%;
    outline: 3px solid transparent;
    outline-offset: 2px;
  }

  input:checked ~ img {
    outline-color: var(--m-accent);
  }

  input:checked ~ span {
    font-weight: 600;
    color: var(--m-label);
  }

  label:has(input:focus-visible) {
    border-radius: 12px;
    outline: 2px solid var(--m-accent);
  }
`;

interface AvatarPickerProps {
  roleId?: string;
  value?: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

export function AvatarPicker({ roleId, value, onChange, disabled }: AvatarPickerProps) {
  const chosen = avatarOf(value, roleId);
  return (
    <Picker disabled={disabled}>
      <legend>Аватар</legend>
      {avatarsFor(roleId).map((key) => (
        <label key={key}>
          <input type="radio" name="avatar" value={key} checked={chosen === key} onChange={() => onChange(key)} />
          <img src={src(key)} alt="" width={76} height={76} draggable={false} />
          <span>{AVATAR_LABELS[key]}</span>
        </label>
      ))}
    </Picker>
  );
}
