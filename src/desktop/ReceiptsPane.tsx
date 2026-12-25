import { useState } from "react";
import { HiPlus } from "react-icons/hi2";

import { usePageTitle } from "../hooks/usePageTitle";
import { NavButton } from "../mobile/ui/NavBar";
import { LargeTitle, Screen } from "../mobile/ui/Screen";
import { UploadSheet } from "../views/mobile/Import/UploadSheet";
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
          <NavButton type="button" aria-label="Завантажити файл" onClick={() => setImporting(true)}>
            <HiPlus size={24} aria-hidden="true" />
          </NavButton>
        }
      />
      <ReceiptList />
      {importing && <UploadSheet open onOpenChange={setImporting} />}
    </Screen>
  );
}
