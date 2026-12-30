import { useState, useEffect, useCallback } from "react";
import { useTranslation } from "react-i18next";
import { isAxiosError } from "axios";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";

import api from "../../services/Axios";
import { useAuth } from "../../context/AuthContext";
import { touchLock } from "../../utils/appLock";
import { readHint } from "../../utils/passkey";
import { usePasskeySignIn } from "./usePasskeySignIn";
import { useSignedIn } from "./useSignedIn";
import { giftWaits } from "../../views/mobile/Gift/giftState";

// Вхід за PIN і, якщо на пристрої вже є ключ, за Face ID. Сторінку /pin-login у
// потік входу не підключаємо (рішення Vlad).
export function usePinLogin() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { unlock } = useAuth();
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const signedIn = useSignedIn();
  const canUseBiometrics = !!readHint();
  const passkey = usePasskeySignIn({ enabled: canUseBiometrics, onSignedIn: signedIn });

  const handlePinSubmit = useCallback(async (finalPin: string) => {
    setLoading(true);
    setError("");
    try {
      const email = localStorage.getItem("user_email");
      if (!email) {
        toast.error("User email not found. Please log in with password.");
        navigate("/login");
        return;
      }

      const response = await api.post("/login/pin", { email, pin: finalPin });
      
      const { access_token, user, token } = response.data;
      const finalToken = access_token || token;

      if (!finalToken) {
        throw new Error("No token received from server");
      }

      // Завантажене могло належати іншому акаунту.
      queryClient.clear();
      localStorage.setItem("token", finalToken);
      
      if (user) {
        queryClient.setQueryData(["me", finalToken], user);
        
        if (user.name) localStorage.setItem("user_name", user.name);
        if (user.id) localStorage.setItem("user_id", user.id);
        if (user.email) localStorage.setItem("user_email", user.email);
        localStorage.setItem("has_pin", "true");
        localStorage.setItem("has_passkeys", String(!!user.has_passkeys));
      }

      unlock();
      touchLock();
      
      toast.success(t("auth:auth.login_alert_success", { name: user?.name || "" }));
      navigate(giftWaits() ? "/gift" : "/dashboard", { replace: true, state: { unlocked: true } });
    } catch (err: unknown) {
      // З увімкненим кодом заходять паролем: там є поле для другого кроку.
      if (isAxiosError(err) && err.response?.data?.code === "otp_required") {
        toast(t("auth:auth.otp_use_password", "Увімкнено вхід із кодом. Увійдіть паролем."));
        navigate("/login");
        return;
      }
      console.error("PIN login ERROR detail:", err);
      setError(t("auth:auth.login_alert_error"));
      
      setTimeout(() => {
        setPin("");
        setError("");
      }, 1000);
    } finally {
      setLoading(false);
    }
  }, [t, navigate, unlock, queryClient]);

  useEffect(() => {
    if (pin.length === 4) {
      handlePinSubmit(pin);
    }
  }, [pin, handlePinSubmit]);

  return {
    t,
    pin,
    setPin,
    loading,
    error: error || passkey.error,
    passkeyLoading: passkey.checking,
    canUseBiometrics,
    loginWithBiometrics: () => passkey.signIn(readHint()?.ids),
    goToPassword: () => navigate("/login"),
  };
}
