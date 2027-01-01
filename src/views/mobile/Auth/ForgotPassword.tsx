import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { useLocation } from "react-router-dom";

import { usePageTitle } from "../../../hooks/usePageTitle";
import { useIsMobile } from "../../../hooks/useIsMobile";
import { forgotPasswordApi } from "../../../services/apiAuth";
import { errorText } from "../Settings/family";
import { AuthLink, AuthShell } from "./AuthShell";
import { FieldGroup, FieldHint, FieldRow, FormColumn, SubmitButton } from "./AuthFields";
import { looksLikeEmail } from "./validation";

// Забутий пароль: посилання приходить у підключений Telegram. Чи є такий акаунт,
// сервер не каже, тож відповідь для всіх однакова.

export default function ForgotPassword() {
  usePageTitle("Новий пароль");
  const isMobile = useIsMobile();
  const { state } = useLocation();
  const [email, setEmail] = useState<string>(typeof state?.email === "string" ? state.email : "");
  const [error, setError] = useState("");
  const ask = useMutation({
    mutationFn: forgotPasswordApi,
    onError: (err) => setError(errorText(err, "Не вдалося надіслати. Перевірте інтернет і спробуйте ще раз.")),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!looksLikeEmail(email)) {
      setError("Вкажіть email у форматі name@example.com");
      document.getElementById("email")?.focus();
      return;
    }
    setError("");
    ask.mutate(email.trim());
  };

  const back = <AuthLink to="/login">Повернутися до входу</AuthLink>;

  if (ask.isSuccess)
    return (
      <AuthShell
        title="Перевірте Telegram"
        subtitle="Якщо до акаунта підключено Telegram, бот уже надіслав посилання. Воно діє 30 хвилин."
        footer={<span>Нічого не прийшло? Новий пароль може поставити адмін вашої родини: «Налаштування» → «Родина».</span>}
      >
        {back}
      </AuthShell>
    );

  return (
    <AuthShell title="Новий пароль" subtitle="Надішлемо посилання в підключений Telegram" footer={back}>
      <FormColumn onSubmit={submit} noValidate>
        <FieldGroup>
          <FieldRow
            autoFocus={!isMobile}
            id="email"
            name="email"
            label="Email"
            type="email"
            inputMode="email"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="send"
            disabled={ask.isPending}
            value={email}
            onChange={setEmail}
          />
        </FieldGroup>
        <FieldHint>{error}</FieldHint>
        <SubmitButton pending={ask.isPending}>Надіслати посилання</SubmitButton>
      </FormColumn>
    </AuthShell>
  );
}
