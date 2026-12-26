import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { uk, enUS } from "date-fns/locale";
import {
  HiOutlineCamera,
  HiOutlineLink,
  HiOutlineReceiptPercent,
} from "react-icons/hi2";

import { useSettings } from "../../../context/SettingsContext";
import { useIsMobile } from "../../../hooks/useIsMobile";
import { plural } from "../../../mobile/plural";
import { Empty } from "../../../mobile/ui/Empty";
import { Amount, Group, Row, Section } from "../../../mobile/ui/Group";
import { ScreenState } from "../../../mobile/ui/Loader";
import { Tile } from "../../../mobile/ui/Tile";
import {
  getInboxApi,
  getInboxMatchesApi,
  PENDING_INBOX_STATUSES,
  type InboxEntry,
} from "../../../services/apiInbox";
import { formatMoney } from "../../../utils/helpers";
import { INBOX_ACTION, receiptTitle } from "./inboxLabels";
import { MatchesSheet } from "./MatchesSheet";

// Черга чеків, які чекають на дію: вкладка «Чеки» на телефоні, колонка списку на ПК.

// Підсумок над чеками, як на старій сторінці: що саме чекає на дію.
function inboxSummary(entries: InboxEntry[]) {
  const noAccount = entries.filter((e) => e.status === "needs_account").length;
  const review = entries.filter((e) => e.status === "needs_review").length;
  const parts = [
    noAccount ? `${noAccount} без рахунку` : "",
    review ? `${review} на перевірці` : "",
  ].filter(Boolean);
  return parts.length
    ? parts.join(" · ")
    : `${entries.length} ${plural(entries.length, "готовий", "готові", "готових")} до звʼязування`;
}

function ReceiptRow({ entry }: { entry: InboxEntry }) {
  const { currency, language } = useSettings();
  const locale = language === "uk" ? uk : enUS;
  const title = receiptTitle(entry);
  const when = entry.occurred_at ?? entry.created_at;
  // Як у старому списку: статус, дата, рахунок і кількість позицій.
  const itemCount = entry.receipt_source?.items?.length ?? 0;
  const subtitle = [
    INBOX_ACTION[entry.status] ?? entry.status,
    when
      ? format(
          new Date(when),
          new Date(when).getFullYear() === new Date().getFullYear()
            ? "d MMM"
            : "d MMM yyyy",
          { locale },
        )
      : null,
    entry.selected_account?.name,
    itemCount
      ? `${itemCount} ${plural(itemCount, "товар", "товари", "товарів")}`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <Row
      to={`/inbox/${entry.id}`}
      leading={
        <Tile
          tint="gray"
          icon={
            entry.source_type === "photo" ? (
              <HiOutlineCamera size={20} />
            ) : (
              <HiOutlineReceiptPercent size={20} />
            )
          }
        />
      }
      title={title}
      subtitle={subtitle}
      wrapSubtitle
      trailing={
        entry.total !== null ? (
          <Amount>
            {formatMoney(entry.total, entry.currency || currency, language)}
          </Amount>
        ) : undefined
      }
      chevron
    />
  );
}

export function ReceiptList() {
  const isMobile = useIsMobile();
  const inbox = useQuery({
    queryKey: ["inbox", "mobile-pending"],
    queryFn: () =>
      getInboxApi({ status: [...PENDING_INBOX_STATUSES], limit: 100 }),
  });
  const entries = inbox.data?.data ?? [];
  const { data: found = [] } = useQuery({
    queryKey: ["inbox", "matches"],
    queryFn: getInboxMatchesApi,
    enabled: entries.length > 1,
  });
  // Показуємо лише те, що є в списку нижче.
  const matches = found.filter((m) => entries.some((e) => e.id === m.inbox_id));
  const [matching, setMatching] = useState(false);

  if (entries.length === 0)
    return inbox.isLoading ? <ScreenState loading /> : (
      <Empty pose="cheky" title="Усі чеки розібрано">
        {isMobile
          ? "Новий можна додати кнопкою «+»: сфотографувати або завантажити файл."
          : "Новий можна завантажити кнопкою вгорі або надіслати боту в Telegram."}
      </Empty>
    );
  return (
    <>
      {matches.length > 1 && (
        <Group>
          <Row
            onClick={() => setMatching(true)}
            leading={<Tile tint="green" icon={<HiOutlineLink size={20} />} />}
            title={`Знайшлись операції для ${matches.length} ${plural(matches.length, "чека", "чеків", "чеків")}`}
            subtitle="Перевірити й звʼязати разом"
            wrapSubtitle
            chevron
          />
        </Group>
      )}
      <Section caption={inboxSummary(entries)}>
        <Group>
          {entries.map((entry) => (
            <ReceiptRow key={entry.id} entry={entry} />
          ))}
        </Group>
      </Section>
      {matching && (
        <MatchesSheet
          matches={matches}
          entries={entries}
          onClose={() => setMatching(false)}
        />
      )}
    </>
  );
}
