import styled from "styled-components";

import { Row } from "../../mobile/ui/Group";
import type { AuditLog } from "../../services/apiAdminUsers";
import { auditSubject, auditTime, auditTitle, isAlarming } from "./audit";

// Час ліворуч стовпчиком, одразу за ним подія: око не бігає через увесь екран.
const Time = styled.time`
  flex-shrink: 0;
  width: 44px;
  font-size: 14px;
  color: var(--m-label-2);
  font-variant-numeric: tabular-nums;
`;

export function AuditRow({ log, when, onClick }: { log: AuditLog; when?: string; onClick?: () => void }) {
  const title = auditTitle(log);
  return (
    <Row
      onClick={onClick}
      leading={<Time dateTime={log.created_at}>{auditTime(log.created_at)}</Time>}
      title={isAlarming(log) ? <span style={{ color: "var(--m-warn)" }}>{title}</span> : title}
      subtitle={[when, auditSubject(log)].filter(Boolean).join(" · ")}
    />
  );
}
