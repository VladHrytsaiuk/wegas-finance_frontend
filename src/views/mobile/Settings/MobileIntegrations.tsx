import { useState } from "react";
import { format, isToday } from "date-fns";
import { uk } from "date-fns/locale";
import { HiOutlinePaperAirplane } from "react-icons/hi2";

import { usePageTitle } from "../../../hooks/usePageTitle";
import { plural } from "../../../mobile/plural";
import { ConfirmSheet } from "../../../mobile/ui/ConfirmSheet";
import { Footnote } from "../../../mobile/ui/Field";
import { Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { Tile } from "../../../mobile/ui/Tile";
import { MonobankSheet } from "./MonobankSheet";
import { SettingsScreen } from "./SettingsScreen";
import type { MonoConnection } from "../../../services/apiMonobank";
import { useIntegrations } from "./useIntegrations";

// Інтеграції: Monobank (автоімпорт операцій) і Telegram Receipts (чеки через бота).

/** «Оновлено о 14:05, перевіряємо кожні 2 хвилини» або що заважає. */
function monoNote({ last_sync, last_error, poll_minutes }: MonoConnection) {
  if (last_error === "token") return "Monobank більше не приймає токен. Відкрийте «Налаштувати рахунки» й вставте новий: рахунки та операції залишаться.";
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
  const [confirmMono, setConfirmMono] = useState(false);
  const [confirmTg, setConfirmTg] = useState(false);

  const needsToken = mono.connection?.last_error === "token";
  const monoStatus = mono.syncing ? "Синхронізація…" : mono.checking ? "" : needsToken ? "Потрібен новий токен" : mono.connected ? "Підключено" : "Не підключено";
  const tgStatus = telegram.waitingStart ? "Очікуємо Start…" : telegram.loading ? "" : telegram.linked ? "Підключено" : "Не підключено";
  const bot = telegram.status?.bot_username;

  return (
    <SettingsScreen title="Інтеграції">
      <Section caption="Monobank">
        <Group>
          <Row
            onClick={mono.syncing ? undefined : () => setMonoOpen(true)}
            leading={<Tile logo="icon_monobank.svg" size={36} />}
            title={mono.connected ? "Налаштувати рахунки" : "Підключити Monobank"}
            subtitle="Автоматичний імпорт транзакцій і балансів"
            wrapSubtitle
            trailing={<Meta>{monoStatus}</Meta>}
            chevron={!mono.syncing}
          />
          {mono.connected && (
            <Row
              onClick={mono.syncing || mono.forceSyncing ? undefined : () => void mono.forceSync()}
              title="Синхронізувати зараз"
              trailing={mono.syncing || mono.forceSyncing ? <Meta>Триває…</Meta> : undefined}
            />
          )}
          {mono.connected && (
            <Row
              onClick={mono.syncing ? undefined : () => setConfirmMono(true)}
              title={<span style={{ color: "var(--m-danger)" }}>Відключити синхронізацію</span>}
            />
          )}
        </Group>
        {mono.connection && !mono.syncing && (
          <Footnote style={mono.connection.last_error ? { color: "var(--m-warn)" } : undefined}>{monoNote(mono.connection)}</Footnote>
        )}
      </Section>

      <Section caption="Telegram Receipts">
        <Group>
          <Row
            leading={<Tile icon={<HiOutlinePaperAirplane size={20} />} tint="blue" size={36} />}
            title="Чеки через Telegram"
            subtitle={
              telegram.linked && telegram.status?.telegram_username
                ? `Бот ${bot ? `@${bot}` : ""} · акаунт @${telegram.status.telegram_username}`
                : bot
                  ? `Бот @${bot}`
                  : "Прив'язка Telegram-бота для XML та URL чеків"
            }
            wrapSubtitle
            trailing={<Meta>{tgStatus}</Meta>}
          />
          {telegram.linked ? (
            <Row
              onClick={bot ? () => (window.location.href = `https://t.me/${bot}`) : undefined}
              title="Відкрити бота"
              chevron
            />
          ) : (
            <Row
              onClick={telegram.busy ? undefined : () => void telegram.connect()}
              title="Підключити Telegram"
              trailing={telegram.busy ? <Meta>Зачекайте…</Meta> : undefined}
              chevron={!telegram.busy}
            />
          )}
          {(telegram.linked || !telegram.webhookConfigured) && (
            <Row
              onClick={telegram.busy ? undefined : telegram.syncWebhook}
              title="Оновити webhook"
              trailing={!telegram.webhookConfigured ? <Meta>Не налаштовано</Meta> : undefined}
            />
          )}
          {telegram.linked && (
            <Row
              onClick={telegram.busy ? undefined : () => setConfirmTg(true)}
              title={<span style={{ color: "var(--m-danger)" }}>Відв&apos;язати Telegram</span>}
            />
          )}
        </Group>
        {!telegram.linked && !telegram.loading && (
          <Footnote>
            {telegram.webhookConfigured
              ? "Натисніть Start у боті — статус оновиться сам."
              : "Натисніть «Підключити» — бот відкриється автоматично."}
          </Footnote>
        )}
      </Section>

      {monoOpen && <MonobankSheet open={monoOpen} onOpenChange={(open) => !open && setMonoOpen(false)} />}
      <ConfirmSheet
        open={confirmMono}
        onOpenChange={setConfirmMono}
        message="Відключити Monobank? Автоматична синхронізація зупиниться, уже завантажені транзакції залишаться в історії."
        actions={[{ label: "Відключити", destructive: true, onSelect: () => mono.disconnect.mutate() }]}
      />
      <ConfirmSheet
        open={confirmTg}
        onOpenChange={setConfirmTg}
        message="Відв'язати Telegram? Чеки через бота більше не надходитимуть."
        actions={[{ label: "Відв'язати", destructive: true, onSelect: () => telegram.revoke() }]}
      />
    </SettingsScreen>
  );
}
