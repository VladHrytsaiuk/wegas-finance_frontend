import { useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import styled from "styled-components";

import { SkipLink } from "../components/ui/SkipLink";
import { SyncWidget } from "../components/ui/Feedback/SyncWidget";
import { MobileTokens } from "../mobile/tokens";
import { ConnectionNotice } from "../mobile/ui/ConnectionNotice";
import { isModifierPressed } from "../utils/platform";
import { AddSheet } from "../views/mobile/AddSheet/AddSheet";
import { ReceiptImportSheet } from "../views/mobile/Inbox/ReceiptImportSheet";
import { DETAIL_WIDTH, FRAME_GAP } from "./frame";
import { MENU_NARROW, MENU_WIDE } from "./menuWidth";
import { useOpenTransaction } from "./openTransaction";
import { SideMenu } from "./SideMenu";

// Каркас ПК: меню збоку й один екран. Шапки немає — заголовок у самого екрана.

const Shell = styled.div`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  height: 100dvh;
  background: var(--m-canvas);
  color: var(--m-label);
  font-family: var(--m-font);
  -webkit-font-smoothing: antialiased;
`;

const Main = styled.main`
  min-width: 0;
  height: 100dvh;
  overflow: hidden;
  outline: none;

  /* Поки відкрита операція, стрічка поступається їй місцем. */
  &[data-panel] [data-frame] {
    padding-right: calc(${DETAIL_WIDTH} + ${2 * FRAME_GAP}px);
  }
`;

const NARROW_KEY = "sidebar-collapsed";
const AUTO_NARROW = 1000;

export default function DesktopShell() {
  const panel = useOpenTransaction();
  const [narrow, setNarrow] = useState(
    () => localStorage.getItem(NARROW_KEY) === "true" || window.innerWidth < AUTO_NARROW,
  );
  const [adding, setAdding] = useState(false);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    document.documentElement.style.setProperty("--menu-w", `${narrow ? MENU_NARROW : MENU_WIDE}px`);
  }, [narrow]);

  const toggle = () =>
    setNarrow((prev) => {
      localStorage.setItem(NARROW_KEY, String(!prev));
      return !prev;
    });

  // N або Cmd/Ctrl+A — нова операція, «/» — пошук на екрані. Лише коли зараз
  // нічого не вводять і немає діалогу. Клавіша за місцем: працює в будь-якій розкладці.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName || "")) return;
      if (document.querySelector('[role="dialog"]')) return;
      const plain = !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey;
      if ((plain && e.code === "KeyN") || (isModifierPressed(e) && e.code === "KeyA")) {
        e.preventDefault();
        setAdding(true);
      } else if (plain && e.code === "Slash") {
        const search = document.querySelector<HTMLInputElement>('#main input[type="search"]');
        if (!search) return;
        e.preventDefault();
        search.focus();
        search.select();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <Shell>
      <MobileTokens />
      <SkipLink />
      <SideMenu narrow={narrow} onToggle={toggle} onAdd={() => setAdding(true)} />
      <Main id="main" tabIndex={-1} data-panel={panel ? "" : undefined}>
        <Outlet />
      </Main>
      <SyncWidget />
      <ConnectionNotice />
      <AddSheet open={adding} onOpenChange={setAdding} onOpenReceiptImport={() => setImporting(true)} />
      {importing && <ReceiptImportSheet open onOpenChange={setImporting} />}
    </Shell>
  );
}
