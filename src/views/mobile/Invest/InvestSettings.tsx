import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";

import { getInvestBackupApi, refreshPricesApi, type InvestSettings as Settings } from "../../../services/apiInvest";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { plural } from "../../../mobile/plural";
import { Footnote, Switch, TextAction } from "../../../mobile/ui/Field";
import { Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { SettingsScreen } from "../Settings/SettingsScreen";
import { DataState } from "./DataState";
import { LOT_METHODS } from "./AccountSheet";
import { FieldRow, PickRow } from "./fields";
import { FreeMoneySheet } from "./FreeMoneySheet";
import { timeText } from "./format";
import { CurrencySwitch } from "./parts";
import { showError, useInvestSettings, useOverview, useRefreshInvest, useSaveInvestSettings } from "./useInvest";

// Параметри простору. Зберігаються одразу, окремої кнопки немає.

const PROVIDERS: { value: Settings["quote_provider"]; label: string }[] = [
  { value: "", label: "не підключено" },
  { value: "twelvedata", label: "Twelve Data" },
  { value: "finnhub", label: "Finnhub" },
];

const PROVIDER_NOTE: Record<Settings["quote_provider"], React.ReactNode> = {
  "": "Криптовалюта, метали, курси й ОВДП оновлюються без ключа. Він потрібен лише для цін акцій та ETF. Без нього беремо ціни зі звіту брокера або ті, що вкажете самі.",
  twelvedata: (
    <>
      Безкоштовно 800 запитів на день: акції та ETF зі США. Для європейських бірж потрібен платний тариф. Ключ:{" "}
      <a href="https://twelvedata.com/account/api-keys" target="_blank" rel="noreferrer">
        twelvedata.com
      </a>
      .
    </>
  ),
  finnhub: (
    <>
      Безкоштовно для акцій та ETF зі США. Ключ:{" "}
      <a href="https://finnhub.io/dashboard" target="_blank" rel="noreferrer">
        finnhub.io
      </a>
      .
    </>
  ),
};

const shares = (values: number[], current: number) => [...new Set([...values, current])].sort((a, b) => a - b).map((n) => ({ value: String(n), label: `${n}%` }));

export default function InvestSettings() {
  usePageTitle("Параметри інвестицій");
  const refresh = useRefreshInvest();
  const query = useInvestSettings();
  const { data: settings } = query;
  const { data: overview } = useOverview();
  const { data: backup } = useQuery({ queryKey: ["invest", "backup"], queryFn: getInvestBackupApi });
  const save = useSaveInvestSettings();
  const [key, setKey] = useState("");
  const [changing, setChanging] = useState(false);
  const [free, setFree] = useState(false);

  const prices = useMutation({
    mutationFn: refreshPricesApi,
    onSuccess: async (result) => {
      await refresh();
      const missing = result.missing ?? [];
      if (missing.length) toast(`Без свіжої ціни: ${missing.slice(0, 4).join(", ")}${missing.length > 4 ? ` і ще ${missing.length - 4}` : ""}`, { duration: 6000 });
      else toast.success(result.updated ? `Оновлено ${result.updated} ${plural(result.updated, "ціну", "ціни", "цін")}` : "Ціни вже свіжі");
    },
    onError: showError("Не вдалося оновити ціни"),
  });

  const frame = { title: "Параметри", backLabel: "Ще", backTo: "/investments/more" };
  if (!settings) {
    return (
      <SettingsScreen {...frame}>
        <DataState query={query} />
      </SettingsScreen>
    );
  }

  const saveKey = () =>
    save.mutate(
      { quote_key: key.trim() },
      {
        onSuccess: () => {
          setKey("");
          setChanging(false);
          toast.success("Ключ збережено");
        },
      },
    );
  const askKey = !!settings.quote_provider && (!settings.has_quote_key || changing);

  return (
    <SettingsScreen {...frame}>
      <Section title="Як показувати">
        <Group>
          <Row title="Валюта сум" trailing={<CurrencySwitch />} />
        </Group>
      </Section>

      <Section title="Вільні гроші">
        <Group>
          <Row onClick={() => setFree(true)} disabled={!overview?.free} title="Подушка безпеки й рахунки" trailing={<Meta>{settings.cushion_months} міс.</Meta>} chevron />
        </Group>
      </Section>

      <Section title="Коли попереджати">
        <Group>
          <PickRow title="Один актив займає понад" value={String(settings.concentration_pct)} options={shares([15, 20, 25, 30, 40, 50], settings.concentration_pct)} onChange={(value) => save.mutate({ concentration_pct: Number(value) })} />
          <PickRow title="Частка відхилилась на" value={String(settings.drift_pct)} options={shares([3, 5, 10, 15], settings.drift_pct)} onChange={(value) => save.mutate({ drift_pct: Number(value) })} />
          <Row
            title="Писати в Telegram"
            subtitle={settings.telegram_linked ? "Виплати, строк токена, податки" : "Спершу підключіть Telegram в інтеграціях"}
            wrapSubtitle
            to={settings.telegram_linked ? undefined : "/settings/integrations"}
            trailing={settings.telegram_linked ? <Switch label="Писати в Telegram" checked={settings.notify_telegram} onChange={(notify_telegram) => save.mutate({ notify_telegram })} /> : undefined}
            chevron={!settings.telegram_linked}
          />
        </Group>
      </Section>

      <Section title="Ціни акцій та ETF" action={<TextAction disabled={prices.isPending} onClick={() => prices.mutate()}>{prices.isPending ? "Оновлюємо…" : "Оновити зараз"}</TextAction>}>
        <Group>
          <PickRow title="Звідки брати" value={settings.quote_provider} options={PROVIDERS} onChange={(value) => save.mutate({ quote_provider: value as Settings["quote_provider"] })} />
          {askKey && (
            <FieldRow
              title="Ключ"
              type="password"
              autoComplete="off"
              autoCapitalize="none"
              placeholder="Вставте ключ"
              value={key}
              onChange={setKey}
              onKeyDown={(e) => e.key === "Enter" && key.trim() && saveKey()}
              after={
                <TextAction disabled={!key.trim() || save.isPending} onClick={saveKey}>
                  Зберегти
                </TextAction>
              }
            />
          )}
          {settings.quote_provider && settings.has_quote_key && !changing && <Row title="Ключ" trailing={<TextAction onClick={() => setChanging(true)}>Змінити</TextAction>} />}
        </Group>
        <Footnote>{PROVIDER_NOTE[settings.quote_provider]}</Footnote>
      </Section>

      <Section title="Прибуток і податки">
        <Group>
          <PickRow title="Продаються першими" value={settings.lot_method} options={LOT_METHODS} onChange={(value) => save.mutate({ lot_method: value as Settings["lot_method"] })} />
          <Row
            title="Маю довідку про податок за кордоном"
            subtitle="Тоді сплачене там зменшує податок в Україні"
            wrapSubtitle
            trailing={<Switch label="Зараховувати закордонний податок" checked={settings.foreign_tax_credit} onChange={(foreign_tax_credit) => save.mutate({ foreign_tax_credit })} />}
          />
          <Row to="/investments/taxes/rules" title="Ставки й пільги" chevron />
        </Group>
        <Footnote>Від того, які папери вважати проданими першими, залежить прибуток. Звичайний порядок — куплені раніше.</Footnote>
      </Section>

      <Section title="Дані й безпека">
        <Group>
          <Row to="/investments/settings/history" title="Історія змін" chevron />
          <Row to="/settings/security" title="Вхід із кодом" subtitle="Другий крок під час входу" chevron />
          <Row
            title="Резервні копії"
            subtitle={
              !backup?.last
                ? "Створиться сама найближчим часом"
                : backup.last.ok
                  ? `Остання ${timeText(backup.last.at)}, перевірена відновленням`
                  : `Остання не пройшла перевірку${backup.last_good ? `, справна від ${timeText(backup.last_good.at)}` : ""}`
            }
            wrapSubtitle
            trailing={backup?.count ? <Meta>{backup.count}</Meta> : undefined}
          />
          {(backup?.outside || backup?.outside_failed) && (
            <Row
              title="Копія поза сервером"
              subtitle={`${backup.outside_failed ? "Останню записати не вдалося. " : ""}${backup.outside?.outside_at ? `Разом із фото, ${timeText(backup.outside.outside_at)}` : ""}`}
              wrapSubtitle
            />
          )}
        </Group>
        <Footnote>Копії лежать на сервері поруч із базою. Ключі бірж і брокера в базі зашифровані.</Footnote>
      </Section>
      {free && overview?.free && <FreeMoneySheet free={overview.free} onClose={() => setFree(false)} />}
    </SettingsScreen>
  );
}
