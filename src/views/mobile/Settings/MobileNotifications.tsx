import { Fragment, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import styled from "styled-components";
import { HiOutlineComputerDesktop, HiOutlineDevicePhoneMobile } from "react-icons/hi2";

import { usePageTitle } from "../../../hooks/usePageTitle";
import { ConfirmSheet } from "../../../mobile/ui/ConfirmSheet";
import { Empty } from "../../../mobile/ui/Empty";
import { Footnote, Switch } from "../../../mobile/ui/Field";
import { Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { Hasyk } from "../../../mobile/ui/Hasyk";
import { ScreenState } from "../../../mobile/ui/Loader";
import { ActionButton } from "../../../mobile/ui/Page";
import { Tile } from "../../../mobile/ui/Tile";
import {
  getPushStateApi,
  removePushDeviceApi,
  savePushSettingsApi,
  testPushApi,
  type PushDevice,
  type PushSettings,
  type PushState,
} from "../../../services/apiPush";
import { telegramReceiptsApi } from "../../../services/apiTelegramReceipts";
import { isApplePhone } from "../../../utils/device";
import { formatDate } from "../../../utils/helpers";
import { currentSubscription, pushSupport, subscribePush, unsubscribePush } from "../../../utils/push";
import { SettingsScreen } from "./SettingsScreen";
import { Steps } from "./Steps";
import { errorText } from "./family";

// Сповіщення на екран блокування: вмикаються на кожному пристрої окремо, а що
// саме надсилати — одне для всіх пристроїв людини.

const Friend = styled(Hasyk)`
  align-self: center;
  margin: -8px 0;
`;

const KEY = ["push"];

const KINDS: { key: "reminders" | "money" | "waiting" | "category" | "receipt" | "week" | "invest"; label: string; hint: string }[] = [
  { key: "reminders", label: "Платежі й нагадування", hint: "Коли підходить строк і в сам день" },
  { key: "money", label: "Гроші й бюджети", hint: "Не вистачить на платіж, бюджет майже вичерпано" },
  { key: "waiting", label: "Чекає на вас", hint: "Чеки й оплати, які не вдалося записати самим" },
  { key: "category", label: "Уточнити категорію", hint: "Телефон записав оплату, а що це було, незрозуміло" },
  { key: "receipt", label: "Попросити чек", hint: "Після великої покупки: продукти, аптека, товари для дому" },
  { key: "week", label: "Підсумок тижня", hint: "У неділю ввечері" },
  { key: "invest", label: "Інвестиції", hint: "Виплати, податки, збої підключень" },
];

const QUIET: { from: number; to: number; label: string }[] = [
  { from: 0, to: 0, label: "Без тихих годин" },
  { from: 21, to: 9, label: "21:00–9:00" },
  { from: 22, to: 8, label: "22:00–8:00" },
  { from: 23, to: 7, label: "23:00–7:00" },
  { from: 0, to: 8, label: "0:00–8:00" },
];

const RECEIPT_FROM = [20000, 30000, 50000, 100000];
const fromLabel = (cents: number) => `${cents / 100} ₴`;

export default function MobileNotifications() {
  usePageTitle("Сповіщення");
  const queryClient = useQueryClient();
  const [support, setSupport] = useState(pushSupport);
  const [quiet, setQuiet] = useState(false);
  const [asking, setAsking] = useState(false);
  const [removing, setRemoving] = useState<PushDevice | null>(null);

  const { data: state, isLoading, isError, refetch } = useQuery({
    queryKey: KEY,
    queryFn: async () => getPushStateApi((await currentSubscription())?.endpoint ?? ""),
  });
  const { data: telegram } = useQuery({ queryKey: ["telegram-receipts-link-status"], queryFn: telegramReceiptsApi.getLinkStatus });
  const refresh = () => queryClient.invalidateQueries({ queryKey: KEY });

  const on = !!state?.devices.some((d) => d.current);
  const toggle = useMutation({
    mutationFn: async (enable: boolean) => {
      if (!enable) return unsubscribePush();
      const endpoint = await subscribePush(state?.public_key ?? "");
      setSupport(pushSupport());
      if (endpoint) await testPushApi(endpoint);
      else toast.error("Телефон не дав дозволу на сповіщення");
    },
    onError: (error) => toast.error(errorText(error, "Не вдалося. Спробуйте ще раз.")),
    onSettled: refresh,
  });

  const save = useMutation({
    mutationFn: savePushSettingsApi,
    onMutate: (settings) => {
      const before = queryClient.getQueryData<PushState>(KEY);
      if (before) queryClient.setQueryData<PushState>(KEY, { ...before, settings });
      return { before };
    },
    onError: (_error, _settings, context) => {
      queryClient.setQueryData(KEY, context?.before);
      toast.error("Не вдалося зберегти");
    },
  });
  const set = (change: Partial<PushSettings>) => state && save.mutate({ ...state.settings, ...change });

  const remove = useMutation({
    mutationFn: (device: PushDevice) => (device.current ? unsubscribePush() : removePushDeviceApi({ id: device.id })),
    onError: () => toast.error("Не вдалося вимкнути"),
    onSettled: refresh,
  });

  if (isLoading || isError || !state) {
    return (
      <SettingsScreen title="Сповіщення">
        {isLoading ? (
          <ScreenState loading />
        ) : isError ? (
          <Empty pose="pomylka" title="Не вдалося завантажити" action={{ label: "Спробувати ще раз", onClick: () => void refetch() }}>
            Перевірте звʼязок і спробуйте ще раз.
          </Empty>
        ) : (
          <Empty pose="kava" title="Ще трохи">
            Сповіщення запрацюють після оновлення сервера.
          </Empty>
        )}
      </SettingsScreen>
    );
  }

  const { settings, devices } = state;
  const others = devices.filter((d) => !d.current);
  const quietLabel = QUIET.find((q) => q.from === settings.quiet_from && q.to === settings.quiet_to)?.label ?? `${settings.quiet_from}:00–${settings.quiet_to}:00`;

  return (
    <SettingsScreen title="Сповіщення">
      {!on && <Friend pose={support === "install" ? "telefon" : "spovishchennia"} width={150} />}
      <Section>
        {support === "install" ? (
          <Steps
            title="Спершу поставте WEGAS на головний екран"
            steps={["Відкрийте цей сайт у Safari й натисніть «Поділитися».", "Виберіть «На початковий екран».", "Відкрийте WEGAS з нової іконки й поверніться сюди."]}
            note="iPhone дозволяє сповіщення лише застосункам з іконкою. Потрібна iOS 16.4 або новіша."
          />
        ) : (
          <Group>
            <Row
              title="На цьому пристрої"
              subtitle={
                support === "denied"
                  ? "Заборонено в налаштуваннях пристрою"
                  : support === "unsupported"
                    ? "Цей браузер сповіщень не вміє"
                    : "Зʼявляються на екрані блокування"
              }
              wrapSubtitle
              trailing={
                <Switch label="Сповіщення на цьому пристрої" checked={on} disabled={support !== "ready" || toggle.isPending} onChange={(enable) => toggle.mutate(enable)} />
              }
            />
          </Group>
        )}
        {support === "denied" && (
          <Footnote>
            {isApplePhone()
              ? "Дозвольте їх так: «Параметри» iPhone, «Сповіщення», WEGAS. Потім відкрийте цей екран ще раз."
              : "Дозвольте їх у налаштуваннях сайту в браузері, а потім оновіть сторінку."}
          </Footnote>
        )}
      </Section>

      {devices.length > 0 && (
        <>
          <Section title="Про що писати">
            <Group>
              {KINDS.filter((kind) => settings[kind.key] !== undefined).map((kind) => (
                <Fragment key={kind.key}>
                  <Row
                    title={kind.label}
                    subtitle={kind.hint}
                    wrapSubtitle
                    trailing={<Switch label={kind.label} checked={!!settings[kind.key]} onChange={(value) => set({ [kind.key]: value })} />}
                  />
                  {kind.key === "receipt" && settings.receipt && (
                    <Row onClick={() => setAsking(true)} title="Чек від суми" trailing={<Meta>{fromLabel(settings.receipt_from ?? 0)}</Meta>} chevron />
                  )}
                </Fragment>
              ))}
            </Group>
          </Section>

          <Section title="Як писати">
            <Group>
              <Row
                title="Без сум"
                subtitle="Щоб на заблокованому екрані їх ніхто не бачив"
                wrapSubtitle
                trailing={<Switch label="Без сум" checked={settings.hide_amounts} onChange={(hide_amounts) => set({ hide_amounts })} />}
              />
              <Row onClick={() => setQuiet(true)} title="Тихі години" trailing={<Meta>{quietLabel}</Meta>} chevron />
            </Group>
          </Section>
        </>
      )}

      {others.length > 0 && (
        <Section title="Інші пристрої">
          <Group>
            {others.map((d) => (
              <Row
                key={d.id}
                onClick={() => setRemoving(d)}
                leading={<Tile icon={/iphone|ipad|телефон/i.test(d.name) ? <HiOutlineDevicePhoneMobile size={18} /> : <HiOutlineComputerDesktop size={18} />} tint="gray" size={30} />}
                title={d.name}
                subtitle={`Увімкнено ${formatDate(d.created_at)}`}
                chevron
              />
            ))}
          </Group>
        </Section>
      )}

      {telegram && (
        <Section title="Telegram">
          <Group>
            <Row
              to={telegram.is_linked ? "/reminders" : "/settings/integrations"}
              title={telegram.is_linked ? "Нагадування від бота" : "Підключити бота"}
              subtitle="Працює незалежно від сповіщень. Під нагадуванням є кнопка «Сплачено»: операція запишеться одразу"
              wrapSubtitle
              chevron
            />
          </Group>
        </Section>
      )}

      {on && (
        <ActionButton
          type="button"
          onClick={async () => {
            const endpoint = (await currentSubscription())?.endpoint;
            if (!endpoint) return void refresh();
            await testPushApi(endpoint).then(
              () => toast.success("Надіслано"),
              () => toast.error("Не вдалося надіслати"),
            );
          }}
        >
          Надіслати пробне
        </ActionButton>
      )}

      <ConfirmSheet
        open={quiet}
        onOpenChange={setQuiet}
        message="Коли не турбувати"
        actions={QUIET.map((q) => ({ label: q.label === quietLabel ? `✓ ${q.label}` : q.label, onSelect: () => set({ quiet_from: q.from, quiet_to: q.to }) }))}
      />
      <ConfirmSheet
        open={asking}
        onOpenChange={setAsking}
        message="Просити чек, коли покупка від"
        actions={RECEIPT_FROM.map((from) => ({ label: from === settings.receipt_from ? `✓ ${fromLabel(from)}` : fromLabel(from), onSelect: () => set({ receipt_from: from }) }))}
      />
      <ConfirmSheet
        open={!!removing}
        onOpenChange={(open) => !open && setRemoving(null)}
        message={`Більше не надсилати на «${removing?.name}»?`}
        actions={[{ label: "Вимкнути", destructive: true, onSelect: () => removing && remove.mutate(removing) }]}
      />
    </SettingsScreen>
  );
}
