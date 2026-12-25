import { useState } from "react";
import { format, isToday } from "date-fns";
import { uk } from "date-fns/locale";
import { HiOutlineAdjustmentsHorizontal, HiOutlineArrowPath, HiOutlineLinkSlash, HiOutlinePaperAirplane } from "react-icons/hi2";
import styled from "styled-components";

import { usePageTitle } from "../../../hooks/usePageTitle";
import { plural } from "../../../mobile/plural";
import { MoreMenu, type MenuAction } from "../../../mobile/ui/MoreMenu";
import { ActionButton } from "../../../mobile/ui/Page";
import { Tile } from "../../../mobile/ui/Tile";
import { MonobankSheet } from "./MonobankSheet";
import { ServiceCard } from "./ServiceCard";
import { SettingsScreen } from "./SettingsScreen";
import type { MonoConnection } from "../../../services/apiMonobank";
import { useIntegrations } from "./useIntegrations";

// Інтеграції: Monobank (автоімпорт операцій) і Telegram Receipts (чеки через бота).

const Cards = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

/** «Оновлено о 14:05, перевіряємо кожні 2 хвилини» або що заважає. */
function monoNote({ last_sync, last_error, poll_minutes }: MonoConnection) {
  if (last_error === "token") return "Monobank більше не приймає токен. Вставте новий: рахунки та операції залишаться.";
  const every =
    poll_minutes > 0
      ? `Нові операції перевіряємо ${poll_minutes === 1 ? "щохвилини" : `кожні ${poll_minutes} ${plural(poll_minutes, "хвилину", "хвилини", "хвилин")}`}.`
      : "";
  if (last_error === "bank") return "Monobank зараз не відповідає. Спробуємо ще раз самі.";
  if (last_error) return "Останнє оновлення не вдалося. Спробуємо ще раз самі.";
  if (!last_sync) return every;
  const at = new Date(last_sync);
  return `Оновлено ${isToday(at) ? `о ${format(at, "HH:mm")}` : format(at, "d MMMM, HH:mm", { locale: uk })}. ${every}`;
}

export default function MobileIntegrations() {
  usePageTitle("Інтеграції");
  const { mono, telegram } = useIntegrations();
  const [monoOpen, setMonoOpen] = useState(false);

  const needsToken = mono.connection?.last_error === "token";
  const monoStatus = mono.syncing ? "Синхронізація…" : mono.checking ? "" : needsToken ? "Потрібен новий токен" : mono.connected ? "Підключено" : "Не підключено";
  const tgStatus = telegram.waitingStart ? "Очікуємо Start…" : telegram.loading ? "" : telegram.linked ? "Підключено" : "Не підключено";
  const bot = telegram.status?.bot_username;

  const monoTone = needsToken ? "warn" : mono.connected ? "on" : "off";
  const monoBusy = mono.syncing || mono.forceSyncing;

  const tgActions: MenuAction[] = [
    { label: "Оновити webhook", icon: <HiOutlineArrowPath size={20} aria-hidden="true" />, onSelect: telegram.syncWebhook },
    {
      label: "Відв'язати Telegram",
      icon: <HiOutlineLinkSlash size={20} aria-hidden="true" />,
      destructive: true,
      confirm: "Відв'язати Telegram? Чеки через бота більше не надходитимуть.",
      onSelect: telegram.revoke,
    },
  ];

  return (
    <SettingsScreen title="Інтеграції">
      <Cards>
        <ServiceCard
          tile={<Tile logo="icon_monobank.svg" size={44} />}
          name="Monobank"
          status={monoStatus}
          tone={monoTone}
          menu={
            mono.connected && (
              <MoreMenu
                label="Дії з Monobank"
                disabled={mono.syncing}
                actions={[
                  { label: "Налаштувати рахунки", icon: <HiOutlineAdjustmentsHorizontal size={20} aria-hidden="true" />, onSelect: () => setMonoOpen(true) },
                  {
                    label: "Відключити синхронізацію",
                    icon: <HiOutlineLinkSlash size={20} aria-hidden="true" />,
                    destructive: true,
                    confirm: "Відключити Monobank? Автоматична синхронізація зупиниться, уже завантажені транзакції залишаться в історії.",
                    onSelect: () => mono.disconnect.mutate(),
                  },
                ]}
              />
            )
          }
        >
          <ServiceCard.Text $warn={!!mono.connection?.last_error && !mono.syncing}>
            {(mono.connection && !mono.syncing && monoNote(mono.connection)) || "Операції й баланси карток завантажуватимуться самі."}
          </ServiceCard.Text>
          {!mono.checking && (
            <ServiceCard.Buttons>
              {mono.connected ? (
                <>
                  {needsToken && (
                    <ActionButton data-primary $primary disabled={mono.syncing} onClick={() => setMonoOpen(true)}>
                      Вставити новий токен
                    </ActionButton>
                  )}
                  <ActionButton disabled={monoBusy} onClick={() => void mono.forceSync()}>
                    {mono.forceSyncing ? "Запускаємо…" : "Синхронізувати зараз"}
                  </ActionButton>
                </>
              ) : (
                <ActionButton data-primary $primary disabled={mono.syncing} onClick={() => setMonoOpen(true)}>
                  Підключити Monobank
                </ActionButton>
              )}
            </ServiceCard.Buttons>
          )}
        </ServiceCard>

        <ServiceCard
          tile={<Tile icon={<HiOutlinePaperAirplane size={22} />} tint="blue" size={44} />}
          name="Чеки через Telegram"
          status={tgStatus}
          tone={telegram.linked ? "on" : "off"}
          menu={
            telegram.linked && <MoreMenu label="Дії з Telegram" actions={tgActions} disabled={telegram.busy} />
          }
        >
          <ServiceCard.Text>
            {telegram.linked
              ? `Надсилайте XML або посилання на чек боту${bot ? ` @${bot}` : ""}${telegram.status?.telegram_username ? ` з акаунта @${telegram.status.telegram_username}` : ""}.`
              : telegram.waitingStart
                ? `Натисніть Start у боті${bot ? ` @${bot}` : ""}, і статус оновиться сам.`
                : `Надсилайте XML або посилання на чек боту${bot ? ` @${bot}` : ""}, і він з'явиться в «Чеках». Під час підключення відкриється Telegram: натисніть там Start.`}
          </ServiceCard.Text>
          {!telegram.loading && (
            <ServiceCard.Buttons>
              {telegram.linked ? (
                <ActionButton disabled={!bot} onClick={() => (window.location.href = `https://t.me/${bot}`)}>
                  Відкрити бота
                </ActionButton>
              ) : (
                <ActionButton data-primary $primary disabled={telegram.busy} onClick={() => void telegram.connect()}>
                  {telegram.busy ? "Зачекайте…" : "Підключити Telegram"}
                </ActionButton>
              )}
              {/* Після прив'язки ця дія в меню «⋯». */}
              {!telegram.linked && !telegram.webhookConfigured && (
                <ActionButton disabled={telegram.busy} onClick={telegram.syncWebhook}>
                  Оновити webhook
                </ActionButton>
              )}
            </ServiceCard.Buttons>
          )}
        </ServiceCard>
      </Cards>

      {monoOpen && <MonobankSheet open={monoOpen} onOpenChange={(open) => !open && setMonoOpen(false)} />}
    </SettingsScreen>
  );
}
