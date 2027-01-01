import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { uk } from "date-fns/locale";
import toast from "react-hot-toast";
import { useNavigate, useSearchParams } from "react-router-dom";
import { HiOutlineKey } from "react-icons/hi2";

import { useSettings } from "../../../context/SettingsContext";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { useUserRole } from "../../../hooks/useUserRole";
import { plural } from "../../../mobile/plural";
import { ConfirmSheet, type ConfirmAction } from "../../../mobile/ui/ConfirmSheet";
import { Empty } from "../../../mobile/ui/Empty";
import { TextAction } from "../../../mobile/ui/Field";
import { Amount, Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { ScreenState } from "../../../mobile/ui/Loader";
import { ActionButton } from "../../../mobile/ui/Page";
import { Tile } from "../../../mobile/ui/Tile";
import { getAccountsApi } from "../../../services/apiAccounts";
import {
  assignPhoneApi,
  deletePhoneKeyApi,
  deletePhoneSourceApi,
  discardPhoneOperationApi,
  getPhoneApi,
  type PhoneKey,
  type PhoneOperation,
  type PhoneSource,
} from "../../../services/apiPhone";
import { getUsersApi } from "../../../services/apiUsers";
import { isAndroid } from "../../../utils/device";
import { formatDate, formatMoney } from "../../../utils/helpers";
import { AccountPicker } from "../AddSheet/Pickers";
import { PhoneGuide } from "./PhoneGuide";
import { PhoneReceiptGuide } from "./PhoneReceiptGuide";
import { PhoneSetup } from "./PhoneSetup";
import { PhoneTrySheet } from "./PhoneTrySheet";
import { SettingsScreen } from "./SettingsScreen";
import { errorText } from "./family";
import { GUIDES, type GuideKind } from "./phoneGuideSteps";

// Оплати з телефону: що чекає на рахунок, куди що пишемо, останні записи й підключення.

const TITLE = "Оплати з телефону";
const RECEIPTS = "Чеки через «Поділитися»";
const STATUS: Record<PhoneOperation["status"], string> = {
  recorded: "Записано",
  waiting: "Чекає на рахунок",
  duplicate: "Уже було записано",
  skipped: "Прийде з банку",
};

const when = (at: number) => format(new Date(at), "d MMMM, HH:mm", { locale: uk });
const sum = (op: PhoneOperation) => (
  <Amount $tone={op.type === "income" ? "income" : "default"}>
    {op.type === "income" ? "+" : "−"}
    {formatMoney(op.amount, op.currency)}
  </Amount>
);

type Asking = { op: PhoneOperation } | { source: PhoneSource };

export default function MobilePhone() {
  usePageTitle(TITLE);
  const queryClient = useQueryClient();
  const { language } = useSettings();
  const { user } = useUserRole();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [asking, setAsking] = useState<Asking | null>(null);
  const [picking, setPicking] = useState<Asking | null>(null);
  const [removing, setRemoving] = useState<PhoneKey | null>(null);
  const [setup, setSetup] = useState(false);
  const [secret, setSecret] = useState("");
  const [trying, setTrying] = useState(false);

  const { data: state, isLoading, isError, refetch } = useQuery({ queryKey: ["phone"], queryFn: getPhoneApi });
  const { data: allAccounts = [] } = useQuery({ queryKey: ["accounts"], queryFn: getAccountsApi });
  const { data: users = [] } = useQuery({ queryKey: ["users"], queryFn: getUsersApi });
  const accounts = allAccounts.filter((a) => !a.is_group && !a.is_archived && !a.closed);
  const nameOf = (id: string) => allAccounts.find((a) => a.id === id)?.name;

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["phone"] });
  const failed = (error: unknown) => toast.error(errorText(error, "Не вдалося зберегти. Спробуйте ще раз."));

  const assign = useMutation({
    mutationFn: ({ target, account }: { target: Asking; account: string }) =>
      assignPhoneApi({ ...("op" in target ? { operation_id: target.op.id } : { source_id: target.source.id }), account_id: account }),
    onSuccess: (recorded, { account }) => {
      toast.success(
        !account
          ? "Більше не записуємо"
          : recorded
            ? `Записано ${recorded} ${plural(recorded, "операцію", "операції", "операцій")}`
            : "Рахунок запамʼятали",
      );
      if (recorded) for (const key of ["transactions", "transactions-infinite", "accounts", "account", "stats"]) void queryClient.invalidateQueries({ queryKey: [key] });
    },
    onError: failed,
    onSettled: refresh,
  });
  const remove = useMutation({ mutationFn: (call: () => Promise<void>) => call(), onError: failed, onSettled: refresh });

  if (isLoading || isError || !state) {
    return (
      <SettingsScreen title={TITLE} backLabel="Інтеграції" backTo="/settings/integrations">
        {isLoading ? (
          <ScreenState loading />
        ) : isError ? (
          <Empty pose="pomylka" title="Не вдалося завантажити" action={{ label: "Спробувати ще раз", onClick: () => void refetch() }}>
            Перевірте звʼязок і спробуйте ще раз.
          </Empty>
        ) : (
          <Empty pose="kava" title="Ще трохи">
            Запис оплат запрацює після оновлення сервера.
          </Empty>
        )}
      </SettingsScreen>
    );
  }

  const { keys, sources, waiting, recent } = state;
  // Зі сповіщення «Якою карткою платили?» одразу відкриваємо цю оплату.
  const called = waiting.find((op) => op.id === params.get("pick"));
  const shown: Asking | null = asking ?? (called && !picking ? { op: called } : null);
  const closeAsking = () => {
    setAsking(null);
    if (params.has("pick")) setParams({}, { replace: true });
  };
  const cardLabel = (id: string) => {
    const account = allAccounts.find((a) => a.id === id);
    if (!account) return "";
    const digits = [account.card_number, ...(account.card_numbers ?? [])].find(Boolean)?.slice(-4);
    return `«${account.name}»${digits ? ` •${digits}` : ""}`;
  };
  const showSetup = setup || !!secret || !keys.some((k) => k.last_used_at > 0);

  const guide = params.get("guide");
  if (guide && guide in GUIDES) {
    const kind = guide as GuideKind;
    return (
      <SettingsScreen title={GUIDES[kind].title} backLabel={TITLE} backTo="/settings/phone">
        <PhoneGuide key={kind} kind={kind} secret={secret} onSecret={setSecret} onDone={() => navigate("/settings/phone")} />
      </SettingsScreen>
    );
  }

  if (guide === "receipt" && state.receipts) {
    return (
      <SettingsScreen title={RECEIPTS} backLabel={TITLE} backTo="/settings/phone">
        <PhoneReceiptGuide secret={secret} onSecret={setSecret} />
      </SettingsScreen>
    );
  }

  const choices = (target: Asking): ConfirmAction[] => {
    const pick = { label: "Вибрати рахунок", onSelect: () => setPicking(target) };
    if ("op" in target) {
      const { op } = target;
      const cards = (op.choices ?? []).filter(cardLabel);
      if (cards.length)
        return [
          ...cards.map((id) => ({ label: cardLabel(id), onSelect: () => assign.mutate({ target, account: id }) })),
          { label: "Інший рахунок", onSelect: () => setPicking(target) },
          { label: "Не записувати цю", onSelect: () => remove.mutate(() => discardPhoneOperationApi(op.id)) },
        ];
      const suggested = op.suggested && nameOf(op.suggested);
      return [
        ...(suggested ? [{ label: `На «${suggested}»`, onSelect: () => assign.mutate({ target, account: op.suggested! }) }] : []),
        { ...pick, label: suggested ? "Вибрати інший рахунок" : pick.label },
        { label: "Не записувати цю", onSelect: () => remove.mutate(() => discardPhoneOperationApi(op.id)) },
        { label: "Ніколи не записувати звідси", destructive: true, onSelect: () => assign.mutate({ target, account: "" }) },
      ];
    }
    const { source } = target;
    return [
      { ...pick, label: source.ask ? "Завжди на один рахунок" : pick.label },
      ...(source.account_id ? [{ label: "Не записувати", onSelect: () => assign.mutate({ target, account: "" }) }] : []),
      { label: "Забути й запитати знову", destructive: true, onSelect: () => remove.mutate(() => deletePhoneSourceApi(source.id)) },
    ];
  };

  return (
    <SettingsScreen title={TITLE} backLabel="Інтеграції" backTo="/settings/integrations">
      {waiting.length > 0 && (
        <Section title="Куди записати?">
          <Group>
            {waiting.map((op) => (
              <Row
                key={op.id}
                onClick={() => setAsking({ op })}
                title={op.merchant || op.source}
                subtitle={`${op.merchant ? `${op.source} · ` : ""}${when(op.date)}`}
                wrapSubtitle
                trailing={sum(op)}
                chevron
              />
            ))}
          </Group>
        </Section>
      )}

      {showSetup && (
        <Section title={keys.length ? "Підключити телефон" : "Телефон записує оплати сам"}>
          <PhoneSetup secret={secret} onSecret={setSecret} />
        </Section>
      )}

      {state.receipts && !isAndroid() && (
        <Section title="Чеки">
          <Group>
            <Row to="/settings/phone?guide=receipt" title={RECEIPTS} subtitle="Надсилати чек просто із застосунку АТБ" wrapSubtitle chevron />
          </Group>
        </Section>
      )}

      {sources.length > 0 && (
        <Section title="Що куди записуємо">
          <Group>
            {sources.map((source) => (
              <Row
                key={source.id}
                onClick={() => setAsking({ source })}
                title={source.title}
                subtitle={source.ask ? "Питаємо, якою карткою платили" : source.account_id ? (nameOf(source.account_id) ?? "Рахунку вже немає") : "Не записуємо"}
                chevron
              />
            ))}
          </Group>
        </Section>
      )}

      {recent.length > 0 && (
        <Section title="Останні">
          <Group>
            {recent.map((op) => (
              <Row
                key={op.id}
                to={op.transaction_id ? `/transactions/${op.transaction_id}` : undefined}
                title={op.merchant || op.source}
                subtitle={`${STATUS[op.status]} · ${when(op.date)}`}
                wrapSubtitle
                trailing={sum(op)}
                chevron={!!op.transaction_id}
              />
            ))}
          </Group>
        </Section>
      )}

      {keys.length > 0 && (
        <Section title="Підключення" action={!showSetup && <TextAction onClick={() => setSetup(true)}>Додати телефон</TextAction>}>
          <Group>
            {keys.map((key) => (
              <Row
                key={key.id}
                onClick={() => setRemoving(key)}
                leading={<Tile icon={<HiOutlineKey size={18} />} tint="gray" size={30} />}
                title={key.name}
                subtitle={key.last_used_at ? `Востаннє ${when(key.last_used_at)}` : `Створено ${formatDate(key.created_at)}, ще не писав`}
                wrapSubtitle
                trailing={<Meta translate="no">…{key.tail}</Meta>}
                chevron
              />
            ))}
          </Group>
        </Section>
      )}

      <ActionButton onClick={() => setTrying(true)}>Перевірити сповіщення</ActionButton>

      <ConfirmSheet
        open={!!shown}
        onOpenChange={(open) => !open && closeAsking()}
        message={
          !shown
            ? ""
            : "source" in shown
              ? shown.source.title
              : shown.op.choices?.length
                ? `Якою карткою платили? ${shown.op.merchant || shown.op.source}, ${formatMoney(shown.op.amount, shown.op.currency)}`
                : `${shown.op.source}: запамʼятаємо вибір для наступних оплат`
        }
        actions={shown ? choices(shown) : []}
      />
      <AccountPicker
        open={!!picking}
        onOpenChange={(open) => !open && setPicking(null)}
        title="Куди записувати"
        accounts={accounts}
        users={users}
        currentUserId={user?.id}
        value={picking && "source" in picking ? picking.source.account_id : ""}
        onSelect={(account) => picking && assign.mutate({ target: picking, account })}
        language={language}
      />
      <ConfirmSheet
        open={!!removing}
        onOpenChange={(open) => !open && setRemoving(null)}
        message={`Видалити ключ «${removing?.name}»? Телефон із ним більше нічого не запише. Уже записані операції залишаться.`}
        actions={[
          {
            label: "Видалити ключ",
            destructive: true,
            onSelect: () => {
              if (!removing) return;
              const { id, tail } = removing;
              if (secret.endsWith(tail)) setSecret("");
              remove.mutate(() => deletePhoneKeyApi(id));
            },
          },
        ]}
      />
      {trying && <PhoneTrySheet open onOpenChange={setTrying} />}
    </SettingsScreen>
  );
}
