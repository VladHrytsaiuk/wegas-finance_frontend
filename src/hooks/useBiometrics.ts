import { useEffect, useState } from "react";

import { hasBiometrics } from "../utils/passkey";

/** null — ще зʼясовуємо; далі чи є тут Face ID, відбиток або Windows Hello. */
export function useBiometrics(): boolean | null {
  const [available, setAvailable] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    hasBiometrics().then((yes) => alive && setAvailable(yes));
    return () => {
      alive = false;
    };
  }, []);
  return available;
}
