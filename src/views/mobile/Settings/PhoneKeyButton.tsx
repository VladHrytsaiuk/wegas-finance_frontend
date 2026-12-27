import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";

import { Footnote } from "../../../mobile/ui/Field";
import { ActionButton } from "../../../mobile/ui/Page";
import { createPhoneKeyApi } from "../../../services/apiPhone";
import { deviceName } from "../../../utils/device";
import { errorText } from "./family";

/** Створити ключ для телефону; показуємо його лише раз. */
export function PhoneKeyButton({ android, onSecret }: { android?: boolean; onSecret: (secret: string) => void }) {
  const queryClient = useQueryClient();
  const create = useMutation({
    mutationFn: () => createPhoneKeyApi(android ? "MacroDroid" : `Команди, ${deviceName()}`),
    onSuccess: (made) => {
      onSecret(made.secret);
      return queryClient.invalidateQueries({ queryKey: ["phone"] });
    },
    onError: (error) => toast.error(errorText(error, "Не вдалося створити ключ")),
  });
  return (
    <div>
      <ActionButton $primary disabled={create.isPending} onClick={() => create.mutate()} style={{ width: "100%" }}>
        {create.isPending ? "Створюємо…" : "Створити ключ для телефону"}
      </ActionButton>
      <Footnote>Ключ дозволяє тільки додавати операції. Бачити ваші гроші з ним не можна.</Footnote>
    </div>
  );
}
