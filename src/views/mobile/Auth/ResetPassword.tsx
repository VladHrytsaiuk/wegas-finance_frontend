import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { useLocation, useNavigate } from "react-router-dom";

import { usePageTitle } from "../../../hooks/usePageTitle";
import { resetPasswordApi } from "../../../services/apiAuth";
import { errorText } from "../Settings/family";
import { AuthLink, AuthShell } from "./AuthShell";
import { FieldGroup, FieldHint, FormColumn, PasswordRow, SubmitButton } from "./AuthFields";
import { MIN_PASSWORD } from "./validation";

// Новий пароль за посиланням із Telegram чи від адміністратора. Ключ стоїть після #:
// цю частину адреси браузер на сервер не надсилає.

export default function ResetPassword() {
  usePageTitle("Новий пароль");
  const navigate = useNavigate();
  const token = useLocation().hash.slice(1);
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState("");

  const reset = useMutation({
    mutationFn: resetPasswordApi,
    onSuccess: () => {
      toast.success("Пароль змінено. Увійдіть із новим.");
      navigate("/login", { replace: true });
    },
    onError: (err) => setError(errorText(err, "Не вдалося змінити пароль. Спробуйте ще раз.")),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const problem =
      password.length < MIN_PASSWORD
        ? `Пароль має містити щонайменше ${MIN_PASSWORD} символів`
        : password !== again
          ? "Паролі не збігаються"
          : "";
    setError(problem);
    if (problem) {
      document.getElementById(password.length < MIN_PASSWORD ? "password" : "again")?.focus();
      return;
    }
    reset.mutate({ token, password });
  };

  if (!token)
    return (
      <AuthShell title="Посилання неповне" subtitle="Відкрийте його ще раз із повідомлення або попросіть нове">
        <AuthLink to="/forgot-password">Попросити нове посилання</AuthLink>
      </AuthShell>
    );

  return (
    <AuthShell
      pose="zakhyst"
      title="Новий пароль"
      subtitle="На всіх пристроях доведеться увійти знову"
      footer={<AuthLink to="/forgot-password">Попросити нове посилання</AuthLink>}
    >
      <FormColumn onSubmit={submit} noValidate>
        <FieldGroup>
          <PasswordRow
            id="password"
            name="password"
            label="Новий пароль"
            autoComplete="new-password"
            enterKeyHint="next"
            disabled={reset.isPending}
            value={password}
            onChange={setPassword}
          />
          <PasswordRow
            id="again"
            name="again"
            label="Ще раз"
            autoComplete="new-password"
            enterKeyHint="go"
            disabled={reset.isPending}
            value={again}
            onChange={setAgain}
          />
        </FieldGroup>
        <FieldHint>{error}</FieldHint>
        <SubmitButton pending={reset.isPending}>Зберегти пароль</SubmitButton>
      </FormColumn>
    </AuthShell>
  );
}
