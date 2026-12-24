import { useEffect } from "react";
import toast, { useToasterStore } from "react-hot-toast";

import { useIsMobile } from "../hooks/useIsMobile";

/** На телефоні видно лише останнє повідомлення: стара помилка не висить під новим успіхом. */
export function SingleToast() {
  const isMobile = useIsMobile();
  const { toasts } = useToasterStore();

  useEffect(() => {
    if (!isMobile) return;
    toasts
      .filter((t) => t.visible && t.type !== "loading")
      .slice(1)
      .forEach((t) => toast.dismiss(t.id));
  }, [isMobile, toasts]);

  return null;
}
