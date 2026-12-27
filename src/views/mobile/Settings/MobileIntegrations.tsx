import { useState } from "react";
import { format, isToday } from "date-fns";
import { uk } from "date-fns/locale";
import { HiOutlineAdjustmentsHorizontal, HiOutlineArrowPath, HiOutlineDevicePhoneMobile, HiOutlineLinkSlash, HiOutlinePaperAirplane, HiOutlineSquares2X2 } from "react-icons/hi2";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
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
import { getPhoneApi } from "../../../services/apiPhone";
import { useIntegrations } from "./useIntegrations";

// Інтеграції: Monobank (автоімпорт), чеки через Telegram, оплати й віджет на телефоні.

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
  const { data: phone, isLoading: phoneLoading } = useQuery({ queryKey: ["phone"], queryFn: getPhoneApi });
  const working = (kind: "record" | "widget") => !!phone?.keys.some((k) => k.kind === kind && k.last_used_at > 0);
  const waiting = phone?.waiting.length ?? 0;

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

        <ServiceCard
          tile={<Tile icon={<HiOutlineDevicePhoneMobile size={22} />} tint="green" size={44} />}
          name="Оплати з телефону"
          status={phoneLoading ? "" : waiting ? `Чекають на рахунок: ${waiting}` : working("record") ? "Працює" : "Не підключено"}
          tone={waiting ? "warn" : working("record") ? "on" : "off"}
        >
          <ServiceCard.Text>Телефон сам записує оплати картками інших банків: iPhone через «Команди», Android через MacroDroid.</ServiceCard.Text>
          <ServiceCard.Buttons>
            <ActionButton as={Link} to="/settings/phone">{waiting ? "Вибрати рахунок" : working("record") ? "Відкрити" : "Як підключити"}</ActionButton>
          </ServiceCard.Buttons>
        </ServiceCard>

        <ServiceCard
          tile={<Tile icon={<HiOutlineSquares2X2 size={22} />} tint="orange" size={44} />}
          name="Віджет на екрані"
          status={phoneLoading ? "" : working("widget") ? "Працює" : "Не підключено"}
          tone={working("widget") ? "on" : "off"}
        >
          <ServiceCard.Text>Витрати за сьогодні, бюджети й найближчий платіж на головному екрані iPhone.</ServiceCard.Text>
          <ServiceCard.Buttons>
            <ActionButton as={Link} to="/settings/widget">{working("widget") ? "Відкрити" : "Як додати"}</ActionButton>
          </ServiceCard.Buttons>
        </ServiceCard>
      </Cards>

      {monoOpen && <MonobankSheet open={monoOpen} onOpenChange={(open) => !open && setMonoOpen(false)} />}
    </SettingsScreen>
  );
}
