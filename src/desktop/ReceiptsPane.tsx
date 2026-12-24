import { useState } from "react";
import { HiPlus } from "react-icons/hi2";

import { usePageTitle } from "../hooks/usePageTitle";
import { NavButton } from "../mobile/ui/NavBar";
import { LargeTitle, Screen } from "../mobile/ui/Screen";
import { ReceiptImportSheet } from "../views/mobile/Inbox/ReceiptImportSheet";
import { ReceiptList } from "../views/mobile/Inbox/ReceiptList";

/** Колонка «Чеки» на ПК (на телефоні це вкладка в «Операціях»). */
export default function ReceiptsPane() {
  usePageTitle("Чеки");
  const [importing, setImporting] = useState(false);
  return (
    <Screen>
      <LargeTitle
        title="Чеки"
        trailing={
          <NavButton type="button" aria-label="Завантажити чек" onClick={() => setImporting(true)}>
            <HiPlus size={24} aria-hidden="true" />
          </NavButton>
        }
      />
      <ReceiptList />
      {importing && <ReceiptImportSheet open onOpenChange={setImporting} />}
    </Screen>
  );
}
