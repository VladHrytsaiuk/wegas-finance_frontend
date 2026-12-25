import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useQueryClient } from "@tanstack/react-query";
import styled from "styled-components";

import { useBootstrap } from "../context/BootstrapContext";
import { useLogout } from "../hooks/Auth/useLogout";
import { useIsMobile } from "../hooks/useIsMobile";
import { MobileTokens } from "../mobile/tokens";
import { StatusScreen } from "../mobile/StatusScreen";
import { getMeApi } from "../services/apiUsers";
import { lockDue, readLock, touchLock } from "../utils/appLock";
import { biometricName, confirmHere, hintFor } from "../utils/passkey";

// Замок із «Безпеки»: після перерви екран закрито, доки не підтвердять обличчя.
// Відкриті екрани під ним лишаються на місці, тож недописане не губиться.

// Модальний <dialog> лежить над усіма панелями й сам вимикає сторінку під собою.
const Cover = styled.dialog`
  inset: 0;
  width: 100vw;
  max-width: none;
  height: 100dvh;
  max-height: none;
  margin: 0;
  padding: 0;
  border: none;
  overflow: auto;
  overscroll-behavior: contain;
  background: var(--m-bg);
  color: var(--m-label);
  outline: none;
  /* Відкрита панель вимикає дотики на всій сторінці. */
  pointer-events: auto;

  &::backdrop {
    background: var(--m-bg);
  }
`;

const swallow = (event: Event) => event.stopPropagation();

function LockCover({ children }: { children?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    // Панель під замком не має сприйняти дотик до нього як «закрити».
    const events = ["pointerdown", "mousedown", "touchstart", "focusin"];
    events.forEach((name) => dialog.addEventListener(name, swallow));
    const stay = () => dialog.isConnected && !dialog.open && dialog.showModal();
    dialog.addEventListener("close", stay);
    return () => {
      events.forEach((name) => dialog.removeEventListener(name, swallow));
      dialog.removeEventListener("close", stay);
      dialog.close();
    };
  }, []);

  return createPortal(
    <Cover ref={ref} aria-label="WEGAS Finance закрито" onCancel={(e) => e.preventDefault()}>
      <MobileTokens />
      {children}
    </Cover>,
    document.body,
  );
}

function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const logout = useLogout();
  const [failed, setFailed] = useState(false);
  const name = biometricName();

  const confirm = useCallback(async (): Promise<boolean> => {
    const hint = hintFor(localStorage.getItem("user_id"));
    const ok = !!hint && (await confirmHere(hint.ids));
    if (ok) onUnlock();
    return ok;
  }, [onUnlock]);

  // Питаємо одразу; якщо система чекає на дотик, лишається кнопка.
  useEffect(() => {
    confirm().catch(() => {});
  }, [confirm]);

  const byHand = async () => {
    setFailed(false);
    try {
      setFailed(!(await confirm()));
    } catch (error) {
      // Новий дотик скасував попередній запит: про це мовчимо.
      if (!(error instanceof Error && error.name === "AbortError")) setFailed(true);
    }
  };

  return (
    <StatusScreen
      pose="zakhyst"
      title="З поверненням!"
      message={failed ? "Не вийшло підтвердити. Спробуйте ще раз або увійдіть паролем." : "Підтвердьте, що це ви"}
      actionLabel={name ? `Відкрити з ${name}` : "Підтвердити"}
      onAction={byHand}
      more={[{ label: "Увійти паролем", onAction: logout }]}
    />
  );
}

export function AppLock({ children }: { children: ReactNode }) {
  const isMobile = useIsMobile();
  const queryClient = useQueryClient();
  const { setStage } = useBootstrap();
  const [state, setState] = useState<"open" | "covered" | "locked">(() =>
    localStorage.getItem("token") && lockDue(localStorage.getItem("user_id")) ? "locked" : "open",
  );
  // Холодний старт під замком: екранів ще немає, показувати під ним нічого.
  const [started, setStarted] = useState(state === "open");
  const locked = useRef(state === "locked");
  useEffect(() => {
    locked.current = state === "locked";
  }, [state]);

  useEffect(() => {
    if (started) return;
    setStage("hidden");
    window.dispatchEvent(new Event("app:ready"));
    // Поки людина підтверджує, вхід і профіль уже завантажуються.
    void queryClient.prefetchQuery({ queryKey: ["me"], queryFn: getMeApi });
  }, [started, setStage, queryClient]);

  useEffect(() => {
    const user = () => localStorage.getItem("user_id");
    const leave = () => {
      if (locked.current || readLock(user()) === "off") return;
      touchLock();
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        leave();
        // iOS знімає екран для списку застосунків: сум на знімку бути не має.
        if (isMobile && readLock(user()) !== "off") setState((s) => (s === "open" ? "covered" : s));
      } else {
        setState((s) => (s === "locked" || lockDue(user()) ? "locked" : "open"));
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", leave);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", leave);
    };
  }, [isMobile]);

  const onUnlock = useCallback(() => {
    touchLock();
    setStarted(true);
    setState("open");
  }, []);

  return (
    <>
      {started && children}
      {state !== "open" && <LockCover>{state === "locked" && <LockScreen onUnlock={onUnlock} />}</LockCover>}
    </>
  );
}
