import { useState, type FormEvent } from "react";
import styled from "styled-components";

import { useProfileForm } from "../../../hooks/Settings/useProfile";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { AvatarPicker } from "../../../mobile/ui/Avatar";
import { TextField } from "../../../mobile/ui/Field";
import { ScreenState } from "../../../mobile/ui/Loader";
import { PrimaryButton } from "../../../mobile/ui/Sheet";
import { SettingsScreen } from "./SettingsScreen";

// Профіль: аватар, ім'я й email. «Зберегти» з'являється, коли є що зберігати.

const Form = styled.form`
  display: flex;
  flex-direction: column;
  gap: 18px;
`;

const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

export default function MobileProfile() {
  usePageTitle("Профіль");
  const { state, actions } = useProfileForm();
  const { name, email, avatar, isLoading, isUpdating, user } = state;
  const [checked, setChecked] = useState(false);
  const changed = name !== (user?.name ?? "") || email !== (user?.email ?? "") || avatar !== (user?.avatar_url ?? "");
  const nameError = name.trim() ? undefined : "Впишіть ім'я";
  const emailError = isEmail(email) ? undefined : "Перевірте адресу: має бути як name@example.com";

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!changed || isUpdating) return;
    setChecked(true);
    if (nameError || emailError) {
      e.currentTarget.querySelector<HTMLInputElement>(nameError ? '[name="name"]' : '[name="email"]')?.focus();
      return;
    }
    actions.handleUpdateProfile(e);
  };

  return (
    <SettingsScreen title="Профіль">
      {isLoading ? (
        <ScreenState loading>Завантаження…</ScreenState>
      ) : (
        <Form onSubmit={submit} noValidate>
          <AvatarPicker roleId={user?.role_id} value={avatar} onChange={actions.setAvatar} disabled={isUpdating} />
          <TextField
            label="Ім'я"
            name="name"
            value={name}
            autoComplete="name"
            onChange={actions.setName}
            error={checked ? nameError : undefined}
            disabled={isUpdating}
          />
          <TextField
            label="Email"
            name="email"
            type="email"
            inputMode="email"
            autoCapitalize="none"
            autoComplete="email"
            spellCheck={false}
            value={email}
            onChange={actions.setEmail}
            error={checked ? emailError : undefined}
            disabled={isUpdating}
          />
          {changed && (
            <PrimaryButton type="submit" disabled={isUpdating}>
              {isUpdating ? "Зберігаємо…" : "Зберегти"}
            </PrimaryButton>
          )}
        </Form>
      )}
    </SettingsScreen>
  );
}
