import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import { applyNames, askAboutNames, operationsText, useNamesQuestion } from "./bankNames";
import { ConfirmSheet } from "./ui/ConfirmSheet";

/** «Ще 14 операцій з такою назвою. Поставити й там?» — поверх будь-якого екрана. */
export function BankNamesPrompt() {
  const queryClient = useQueryClient();
  const question = useNamesQuestion();
  // Поки аркуш закривається, текст лишається на місці.
  const [shown, setShown] = useState(question);
  if (question && question !== shown) setShown(question);
  if (!shown) return null;
  return (
    <ConfirmSheet
      open={!!question}
      onOpenChange={(open) => !open && askAboutNames(null)}
      message={`Ще ${operationsText(shown.waiting)} з такою назвою без контрагента. Поставити «${shown.title}» і там?`}
      cancelLabel="Не треба"
      actions={[{ label: "Поставити всюди", onSelect: () => void applyNames(queryClient, shown) }]}
    />
  );
}
