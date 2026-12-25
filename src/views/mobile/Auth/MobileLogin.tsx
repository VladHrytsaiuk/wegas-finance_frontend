import type { FormEvent } from "react";
import { useNavigate } from "react-router-dom";

import { useLogin } from "../../../hooks/Auth/useLogin";
import { useIsMobile } from "../../../hooks/useIsMobile";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { AuthLink, AuthLinkButton, AuthShell } from "./AuthShell";
import {
  FieldGroup,
  FieldRow,
  FormColumn,
  PasswordRow,
  SubmitButton,
} from "./AuthFields";

// Вхід: email і пароль (passkey вимкнено — у PWA працював з багами). Посилання
// на PIN з'являється лише якщо раніше вже було налаштовано PIN, як і на старому екрані.

interface MobileLoginProps {
  setToken: (token: string) => void;
}

export default function MobileLogin({ setToken }: MobileLoginProps) {
  const { state, actions, t } = useLogin({ setToken });
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  usePageTitle(t("auth:auth.login_title", "Вхід"));

  const { email, password, isPending, needsCode, code } = state;
  const hasPin = localStorage.getItem("has_pin") === "true";
  // Кнопка завжди жива: порожнє поле не блокує її мовчки, а саме просить уваги.
  const submit = (e: FormEvent<HTMLFormElement>) => {
    const empty = !email.trim() ? "email" : !password ? "password" : null;
    if (empty) {
      e.preventDefault();
      document.getElementById(empty)?.focus();
      return;
    }
    actions.handleSubmit(e);
  };

  if (needsCode) {
    return (
      <AuthShell
        pose="zakhyst"
        title={t("auth:auth.otp_title", "Код із застосунку")}
        subtitle={t("auth:auth.otp_subtitle", "Відкрийте застосунок із кодами й введіть 6 цифр для WEGAS")}
      >
        <FormColumn onSubmit={actions.handleSubmit} noValidate>
          <FieldGroup>
            <FieldRow
              key="otp"
              autoFocus
              id="otp"
              name="otp"
              label={t("auth:auth.otp_label", "Код або резервний код")}
              type="text"
              autoComplete="one-time-code"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="go"
              disabled={isPending}
              value={code}
              onChange={actions.setCode}
            />
          </FieldGroup>
          <SubmitButton pending={isPending} disabled={code.trim().length < 6}>
            {t("auth:auth.login_button")}
          </SubmitButton>
          <AuthLinkButton type="button" onClick={actions.cancelCode} disabled={isPending}>
            {t("auth:auth.otp_back", "Назад до пароля")}
          </AuthLinkButton>
        </FormColumn>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={t("auth:auth.login_title")}
      subtitle={t("auth:auth.login_subtitle")}
      footer={
        <span>
          {t("auth:auth.login_footer_text")}{" "}
          <AuthLink to="/register">{t("auth:auth.login_footer_link")}</AuthLink>
        </span>
      }
    >
      <FormColumn onSubmit={submit} noValidate>
        <FieldGroup>
          <FieldRow
            autoFocus={!isMobile}
            id="email"
            name="email"
            label={t("auth:auth.login_label_email")}
            type="email"
            inputMode="email"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="next"
            disabled={isPending}
            value={email}
            onChange={actions.setEmail}
          />
          <PasswordRow
            id="password"
            name="password"
            label={t("auth:auth.login_label_password")}
            autoComplete="current-password"
            enterKeyHint="go"
            disabled={isPending}
            value={password}
            onChange={actions.setPassword}
          />
        </FieldGroup>

        <SubmitButton pending={isPending}>
          {t("auth:auth.login_button")}
        </SubmitButton>

        {hasPin && (
          <AuthLinkButton
            type="button"
            onClick={() => navigate("/pin-login")}
            disabled={isPending}
          >
            {t("auth:auth.back_to_pin", "Повернутися до ПІН-коду")}
          </AuthLinkButton>
        )}
      </FormColumn>
    </AuthShell>
  );
}
