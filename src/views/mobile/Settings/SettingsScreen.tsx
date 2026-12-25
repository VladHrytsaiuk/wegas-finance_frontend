import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import styled from "styled-components";

import { desk } from "../../../desktop/pane";
import { NavBar } from "../../../mobile/ui/NavBar";
import { LargeTitle } from "../../../mobile/ui/Screen";
import { Page, Body } from "../../../mobile/ui/Page";

// Каркас вкладеного екрана налаштувань: «‹ Налаштування», великий заголовок, блоки.

/* На широкому екрані назва й її значення мають стояти поруч, а не по краях. */
const Column = styled.div`
  ${desk} {
    max-width: calc(600px + 2 * var(--m-gutter));
  }
`;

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
      <Column>
        <NavBar backLabel={backLabel} onBack={() => navigate(backTo)} trailing={trailing} />
        <Body>
          <LargeTitle title={title} />
          {children}
        </Body>
      </Column>
    </Page>
  );
}
