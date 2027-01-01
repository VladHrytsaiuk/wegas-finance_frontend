import { useState } from "react";
import { HiOutlineBanknotes, HiOutlineChatBubbleOvalLeftEllipsis, HiOutlineCheckCircle, HiOutlineClock, HiOutlineXCircle } from "react-icons/hi2";

import { useSettings } from "../../../context/SettingsContext";
import { useChildMoneyAction, useChores, useMoneyRequests, usePockets } from "../../../hooks/useChildMoney";
import { ConfirmSheet } from "../../../mobile/ui/ConfirmSheet";
import { Amount, Group, Row, Section } from "../../../mobile/ui/Group";
import { Tile } from "../../../mobile/ui/Tile";
import { cancelMoneyRequestApi, type MoneyRequest } from "../../../services/apiChildMoney";
import { formatMoney } from "../../../utils/helpers";
import { nextDateText } from "../Templates/templates";
import { AskMoneySheet } from "./AskMoneySheet";
import { ChildChores } from "./ChildChores";
import { howOften } from "./pocket";

const STATUS = {
  waiting: { icon: <HiOutlineClock size={20} />, tint: "yellow", text: "Чекає відповіді" },
  given: { icon: <HiOutlineCheckCircle size={20} />, tint: "green", text: "Гроші вже твої" },
  declined: { icon: <HiOutlineXCircle size={20} />, tint: "gray", text: "Цього разу ні" },
} as const;

/** Огляд дитини: коли наступні кишенькові, «Попросити гроші» й що на це відповіли. */
export function ChildMoney() {
  const { language } = useSettings();
  const pockets = usePockets();
  const requests = useMoneyRequests();
  const chores = useChores();
  const [asking, setAsking] = useState(false);
  const [cancelling, setCancelling] = useState<MoneyRequest | null>(null);
  const cancel = useChildMoneyAction("Прохання скасовано");

  // Сервер ще старий.
  if (!pockets.data || !requests.data) return null;
  const money = (amount: number, currency: string) => formatMoney(amount, currency, language, amount % 100 !== 0);
  const [pocket] = pockets.data;
  // Справу видно нижче, у «Справах». Одноразова після підтвердження звідти зникає, тож її показуємо тут.
  const listed = requests.data.filter((r) => !r.chore_id || (r.status === "given" && !!chores.data && !chores.data.some((c) => c.id === r.chore_id)));

  return (
    <>
      <Section title="Кишенькові">
        <Group>
          {pocket && (
            <Row
              leading={<Tile icon={<HiOutlineBanknotes size={20} />} />}
              title={`${money(pocket.amount, pocket.currency)} ${howOften(pocket)}`}
              subtitle={`Наступні ${nextDateText(pocket.next_date)}`}
            />
          )}
          {listed.map((request) => {
            const status = STATUS[request.status];
            return (
              <Row
                key={request.id}
                onClick={request.status === "waiting" ? () => setCancelling(request) : undefined}
                leading={<Tile icon={status.icon} tint={status.tint} />}
                title={request.reason || "Прохання про гроші"}
                subtitle={[status.text, request.answer].filter(Boolean).join(". ")}
                wrapSubtitle
                trailing={<Amount $tone={request.status === "given" ? "income" : "muted"}>{money(request.status === "given" ? request.given : request.amount, request.currency)}</Amount>}
              />
            );
          })}
          <Row onClick={() => setAsking(true)} leading={<Tile icon={<HiOutlineChatBubbleOvalLeftEllipsis size={20} />} />} title="Попросити гроші" chevron />
        </Group>
        {asking && <AskMoneySheet onClose={() => setAsking(false)} />}
        <ConfirmSheet
          open={!!cancelling}
          onOpenChange={(open) => !open && setCancelling(null)}
          message="Прохання ще чекає відповіді."
          actions={[{ label: "Скасувати прохання", destructive: true, onSelect: () => cancelling && cancel.mutate(() => cancelMoneyRequestApi(cancelling.id)) }]}
        />
      </Section>
      <ChildChores />
    </>
  );
}
