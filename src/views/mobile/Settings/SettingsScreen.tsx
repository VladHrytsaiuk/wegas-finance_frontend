import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";

import { NavBar } from "../../../mobile/ui/NavBar";
import { LargeTitle } from "../../../mobile/ui/Screen";
import { Page, Body } from "../../../mobile/ui/Page";

// Каркас вкладеного екрана налаштувань: «‹ Налаштування», великий заголовок, блоки.

interface SettingsScreenProps {
  title: string;
  /** Куди веде «‹»; за замовчуванням — у корінь налаштувань. */
  backLabel?: string;
  backTo?: string;
  trailing?: ReactNode;
  children: ReactNode;
}

export function SettingsScreen({
  title,
  backLabel = "Налаштування",
  backTo = "/settings",
  trailing,
  children,
}: SettingsScreenProps) {
  const navigate = useNavigate();
  return (
    <Page>
      <NavBar backLabel={backLabel} onBack={() => navigate(backTo)} trailing={trailing} />
      <Body>
        <LargeTitle title={title} />
        {children}
      </Body>
    </Page>
  );
}
