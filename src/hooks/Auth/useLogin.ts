import { useState, type FormEvent } from "react";
import { AxiosError } from "axios";
import { useMutation } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";

import { loginApi } from "../../services/apiAuth";
import { useSignedIn } from "./useSignedIn";

interface UseLoginProps {
  setToken: (token: string) => void;
}

interface LoginErrorResponse {
  error?: string;
  code?: string;
}

export const useLogin = ({ setToken }: UseLoginProps) => {
  const { t } = useTranslation();
  const signedIn = useSignedIn(setToken);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  // Пароль правильний, але сервер чекає ще й код із застосунку.
  const [needsCode, setNeedsCode] = useState(false);
  const [code, setCode] = useState("");

  const { mutate, isPending } = useMutation({
    mutationFn: loginApi,
    onSuccess: signedIn,
    onError: (error: AxiosError<LoginErrorResponse>) => {
      // Якщо бекенд повертає конкретну помилку текстом
      const reason = error.response?.data?.code;
      if (reason === "otp_required") {
        setNeedsCode(true);
        return;
      }
      if (reason === "otp_invalid") setCode("");
      const msg = error.response?.data?.error || t("auth:auth.login_alert_error");
      toast.error(msg);
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!email || !password || (needsCode && !code.trim())) return;
    mutate({ email, password, otp: needsCode ? code.trim() : undefined });
  };

  return {
    state: {
      email,
      password,
      isPending,
      needsCode,
      code,
    },
    actions: {
      setEmail,
      setPassword,
      handleSubmit,
      setCode,
      cancelCode: () => {
        setNeedsCode(false);
        setCode("");
      },
      login: mutate,
    },
    t,
  };
};
