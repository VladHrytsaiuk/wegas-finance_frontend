import { Suspense, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";

import { useIsMobile } from "../../../hooks/useIsMobile";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { Block, Column, Columns } from "../../../desktop/Board";
import { NavBar } from "../../../mobile/ui/NavBar";
import { Body, Page } from "../../../mobile/ui/Page";
import { LargeTitle, Screen } from "../../../mobile/ui/Screen";

// Каркас екранів простору. На телефоні все одне під одним, на ПК головне зліва,
// решта окремими блоками поруч. Порядок частин у коді — це порядок на телефоні.

interface Props {
  title: string;
  subtitle?: string;
  trailing?: ReactNode;
  /** Вкладка нижнього меню: «Назад» їй не потрібне. */
  tab?: boolean;
  backLabel?: string;
  backTo?: string;
  /** Рідкісні дії «⋯». */
  menu?: ReactNode;
  children: ReactNode;
  /** Блоки під головним. */
  below?: ReactNode[];
  /** Блоки праворуч. */
  side?: ReactNode[];
}

export function InvestScreen({ title, subtitle, trailing, tab, backLabel = "Ще", backTo = "/investments/more", menu, children, below = [], side = [] }: Props) {
  usePageTitle(title);
  const isMobile = useIsMobile();
  const navigate = useNavigate();

  if (isMobile) {
    const content = (
      <>
        <LargeTitle title={title} subtitle={subtitle} trailing={trailing} />
        {children}
        {side}
        {below}
      </>
    );
    if (tab) return <Screen>{content}</Screen>;
    return (
      <Page>
        <NavBar backLabel={backLabel} onBack={() => navigate(backTo)} trailing={menu} />
        <Body>{content}</Body>
      </Page>
    );
  }
  const main = (
    <Column>
      <Block>
        <LargeTitle
          title={title}
          subtitle={subtitle}
          trailing={
            menu ? (
              <span style={{ display: "flex", alignItems: "center", gap: 12 }}>
                {trailing}
                {menu}
              </span>
            ) : (
              trailing
            )
          }
        />
        {children}
      </Block>
      {below.map((node, i) => node && <Block key={i}>{node}</Block>)}
    </Column>
  );
  return (
    <Page>
      {side.some(Boolean) ? (
        <Columns>
          {main}
          <Column>{side.map((node, i) => node && <Block key={i}>{node}</Block>)}</Column>
        </Columns>
      ) : (
        main
      )}
    </Page>
  );
}

/** Панель, яку довантажуємо на вимогу: доки файл їде, екран лишається як був. */
export const Lazy = ({ children }: { children: ReactNode }) => <Suspense fallback={null}>{children}</Suspense>;
