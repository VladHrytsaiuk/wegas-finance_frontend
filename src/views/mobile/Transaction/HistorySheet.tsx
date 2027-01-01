import { useQuery } from "@tanstack/react-query";
import styled from "styled-components";
import { HiOutlineArrowPath } from "react-icons/hi2";

import { useSettings } from "../../../context/SettingsContext";
import { AvatarBadge, AvatarFace } from "../../../mobile/ui/Avatar";
import { Group, Row } from "../../../mobile/ui/Group";
import { ScreenState } from "../../../mobile/ui/Loader";
import { Sheet } from "../../../mobile/ui/Sheet";
import { Tile } from "../../../mobile/ui/Tile";
import { getOperationHistoryApi, type HistoryEntry } from "../../../services/apiHistory";
import { ACTION, changeOf, momentText } from "./history";
import type { TransactionFull } from "./transactionFull";

const Changes = styled.dl`
  display: grid;
  gap: 10px;
  margin: 0;
  padding: 2px 16px 14px;

  div {
    display: grid;
    gap: 1px;
  }

  dt {
    font-size: 13px;
    color: var(--m-label-2);
  }

  dd {
    margin: 0;
    font-size: 15px;
    line-height: 1.35;
    overflow-wrap: anywhere;
    white-space: pre-line;
  }

  del {
    color: var(--m-label-2);
  }
`;

/** Хто змінив; сервер змінює сам, коли підтягує банк чи чек. */
export function WhoBadge({ user }: { user: HistoryEntry["user"] }) {
  if (!user) return <Tile icon={<HiOutlineArrowPath size={18} />} tint="gray" size={30} />;
  return (
    <AvatarBadge aria-hidden="true">
      <AvatarFace person={user} />
    </AvatarBadge>
  );
}

/** Історія однієї операції: хто, коли, що було і що стало. Внизу — поява самої операції. */
export function HistorySheet({ transaction: tx, onClose }: { transaction: TransactionFull; onClose: () => void }) {
  const { language } = useSettings();
  const { data, isLoading } = useQuery({
    queryKey: ["transaction", tx.id, "history"],
    queryFn: () => getOperationHistoryApi(tx.id),
  });

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()} title="Історія змін" cancelLabel="Закрити">
      {isLoading ? (
        <ScreenState loading />
      ) : !data ? (
        <ScreenState>Не вдалося завантажити історію.</ScreenState>
      ) : (
        <>
          {data.map((entry) => (
            <Group key={entry.id} data-history={entry.action}>
              <Row
                leading={<WhoBadge user={entry.user} />}
                title={entry.user?.name ?? "Автоматично"}
                subtitle={entry.action === "changed" ? momentText(entry.at) : `${ACTION[entry.action]} ${momentText(entry.at)}`}
              />
              {entry.fields.length > 0 && (
                <Changes>
                  {entry.fields.map((f, i) => {
                    const { label, was, now } = changeOf(f, language);
                    return (
                      <div key={i}>
                        <dt>{label}</dt>
                        <dd>
                          {was && <del>{was}</del>}
                          {was && now && " → "}
                          {now}
                          {was && !now && ", прибрано"}
                          {f.field === "item" && !was && ", додано"}
                        </dd>
                      </div>
                    );
                  })}
                </Changes>
              )}
            </Group>
          ))}
          {tx.created_at > 0 && (
            <Group>
              <Row
                leading={<WhoBadge user={tx.user ?? null} />}
                title={tx.user?.name ?? "Автоматично"}
                subtitle={`Додано ${momentText(tx.created_at)}`}
              />
            </Group>
          )}
        </>
      )}
    </Sheet>
  );
}
