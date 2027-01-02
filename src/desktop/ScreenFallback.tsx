import { useLocation } from "react-router-dom";

import { useIsMobile } from "../hooks/useIsMobile";
import { SkeletonRows, SkeletonScreen } from "../mobile/ui/Skeleton";
import { Block, Column, Columns } from "./Board";
import { BoardFrame, PaneColumn, Scroller, Split } from "./ListDetail";
import { usePane } from "./pane";

/** Розділи з блоків, а не зі списку й запису поруч. */
const BOARDS = new Set(["", "dashboard", "statistics", "templates", "payments", "reminders", "week", "month", "year", "forecast", "prices", "advice", "investments"]);

/** Обриси екрана, файл якого ще вантажиться, у розкладці цього розділу. */
export function ScreenFallback() {
  const isMobile = useIsMobile();
  const inPane = usePane().kind !== "phone";
  const section = useLocation().pathname.split("/")[1] ?? "";

  if (isMobile || inPane) return <SkeletonScreen />;
  if (BOARDS.has(section))
    return (
      <Scroller data-pane="page">
        <BoardFrame>
          <Columns>
            {[5, 4].map((count) => (
              <Column key={count}>
                <Block>
                  <SkeletonRows count={count} />
                </Block>
                <Block>
                  <SkeletonRows count={count - 1} />
                </Block>
              </Column>
            ))}
          </Columns>
        </BoardFrame>
      </Scroller>
    );
  return (
    <Split data-single={section === "admin" ? "" : undefined}>
      <PaneColumn data-pane="list">
        <SkeletonScreen />
      </PaneColumn>
      {section !== "admin" && (
        <PaneColumn data-pane="detail">
          <SkeletonScreen kind="detail" />
        </PaneColumn>
      )}
    </Split>
  );
}
