import { useState } from "react";
import { isAxiosError } from "axios";
import { useTranslation } from "react-i18next";

import type { AuthResponse } from "../../services/apiAuth";
import { beginPasskeySignInApi, finishPasskeySignInApi } from "../../services/apiPasskeys";
import { askPasskey, clearHint, isCancelled, saveHint } from "../../utils/passkey";
import { usePrepared } from "../usePrepared";

/** Вхід з Face ID: без email, людину сервер упізнає за самим ключем. */
export function usePasskeySignIn({ enabled, onSignedIn }: { enabled: boolean; onSignedIn: (data: AuthResponse) => void }) {
  const { t } = useTranslation();
  const { take, prepare } = usePrepared(beginPasskeySignInApi, enabled);
  // Поки відкрите системне віконце, кнопка жива: iOS іноді його губить.
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");

  const explain = (reason: unknown): string => {
    if (isAxiosError(reason)) {
      const code = reason.response?.data?.code;
      if (code === "passkey_unknown") return t("auth:auth.passkey_unknown");
      if (code === "passkey_expired") return t("auth:auth.passkey_expired");
      return reason.response ? t("auth:auth.passkey_failed") : t("auth:auth.passkey_offline");
    }
    return t("auth:auth.passkey_cancelled");
  };

  const signIn = async (ids?: string[]) => {
    setError("");
    try {
      const prepared = take();
      const { options, session_id } = prepared instanceof Promise ? await prepared : prepared;
      const answer = await askPasskey(options, ids);
      setChecking(true);
      const data = await finishPasskeySignInApi(session_id, answer);
      saveHint(data.user.id, [answer.id]);
      onSignedIn(data);
    } catch (reason) {
      // Новий дотик скасував попередній запит: про це мовчимо.
      if (reason instanceof Error && reason.name === "AbortError") return;
      if (!isCancelled(reason)) console.error("Passkey sign-in failed:", reason);
      if (isAxiosError(reason) && reason.response?.data?.code === "passkey_unknown") clearHint();
      setError(explain(reason));
      void prepare();
    } finally {
      setChecking(false);
    }
  };

  return { signIn, checking, error };
}
