import { useMemo, useState } from "react";
import { moneyInput, parseDecimal, parseMinor } from "../../../mobile/decimal";
import { CURRENCY_CHOICES } from "../../../utils/currency";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { HiCheck, HiOutlineCreditCard } from "react-icons/hi2";

import { BANK_SKINS, PAYMENT_SYSTEMS } from "../../../components/accounts/bankSkins";
import { useBanks } from "../../../hooks/useBanks";
import { useUserRole } from "../../../hooks/useUserRole";
import {
  createAccountApi,
  setAccountCreditApi,
  setAccountVisibilityApi,
  updateAccountApi,
  type Account,
  type AccountPayload,
  type AccountVisibility,
} from "../../../services/apiAccounts";
import type { Bank } from "../../../services/apiBanks";
import { getGoalsApi } from "../../../services/apiGoals";
import { createStorageTypeApi, getStorageTypesApi } from "../../../services/apiStorageTypes";
import { getUsersApi } from "../../../services/apiUsers";
import { bankLogoOf, findBank } from "../../../mobile/bankLogo";
import { ColorSwatches } from "../../../mobile/ui/AppearancePicker";
import { ConfirmSheet } from "../../../mobile/ui/ConfirmSheet";
import { Footnote, RowInput } from "../../../mobile/ui/Field";
import { Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { Segmented } from "../../../mobile/ui/Segmented";
import { PrimaryButton, Sheet, SheetTextButton } from "../../../mobile/ui/Sheet";
import { Tile } from "../../../mobile/ui/Tile";
import { ACCESS } from "./access";
import { numberField } from "../../../mobile/numberField";

// Рахунок: створення й зміна. Картка (банк і вигляд, останні цифри, додаткові номери,
// платіжна система), готівка (колір), накопичення (тип сховища, ціль). Для рахунку,
// що синхронізується з банком, валюта, баланс і вигляд картки заблоковані.

type Mode = "card" | "cash" | "savings";
const MODES = [
  { value: "card" as Mode, label: "Картка" },
  { value: "cash" as Mode, label: "Готівка" },
  { value: "savings" as Mode, label: "Накопичення" },
];
const GOAL_NOTE = "Якщо прив'язати ціль, баланс рахунку стане прогресом цілі.";
// Так закінчують пільговий період українські банки; своє число можна вибрати зі списку.
const GRACE = [0, 31, 25, 20, 15, 10, 5];
const graceLabel = (day: number) => (day === 0 ? "Немає" : day === 31 ? "До кінця наступного місяця" : `До ${day}-го наступного місяця`);
const PAYMENTS = [{ value: "", label: "Інша" }, ...PAYMENT_SYSTEMS];

const modeOf = (account?: Account): Mode =>
  !account ? "card" : account.type === "piggy_bank" ? "savings" : (account.type as Mode) === "cash" ? "cash" : "card";

/** Банку немає в списку. */
const OTHER = "other";

const BankTile = ({ bank }: { bank?: Bank }) => <Tile logo={bankLogoOf(bank)} icon={<HiOutlineCreditCard size={18} />} size={30} />;

const Check = () => <HiCheck size={20} color="var(--m-accent)" aria-label="Обрано" />;

interface AccountSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Без рахунку — створюємо новий. */
  account?: Account;
  onCreated?: (account: Account) => void;
  /** Відкрито поверх іншої панелі. */
  nested?: boolean;
}

export function AccountSheet({ open, onOpenChange, account, onCreated, nested }: AccountSheetProps) {
  const queryClient = useQueryClient();
  const { role, user } = useUserRole();
  const editing = !!account;
  const synced = !!account?.is_synced;

  const { data: users = [] } = useQuery({ queryKey: ["users"], queryFn: getUsersApi });
  const { data: goals = [] } = useQuery({ queryKey: ["goals"], queryFn: getGoalsApi });
  const { data: storageTypes = [] } = useQuery({ queryKey: ["storageTypes"], queryFn: getStorageTypesApi, staleTime: 5 * 60 * 1000 });

  const [mode, setMode] = useState<Mode>(modeOf(account));
  const [name, setName] = useState(account?.name ?? "");
  // Банк і вигляд. Те, що вже записано в картці, не підміняємо, навіть якщо вигляд невідомий.
  const [card, setCard] = useState(() => {
    if (account?.bank_name) return { bank: account.bank_name, design: account.card_type ?? "" };
    const old = account?.icon ? BANK_SKINS[account.icon] : undefined;
    return old ? { bank: old.bankId, design: old.designId } : { bank: "monobank", design: "black" };
  });
  const [cardNumber, setCardNumber] = useState(account?.card_number ?? "");
  const [extraCards, setExtraCards] = useState<string[]>((account?.card_numbers ?? []).filter((m) => m !== account?.card_number));
  const [newMask, setNewMask] = useState("");
  const [paymentSystem, setPaymentSystem] = useState(account?.payment_system ?? "");
  const [balance, setBalance] = useState(account ? moneyInput(account.initial_balance) : "");
  const [currency, setCurrency] = useState(account?.currency ?? "UAH");
  const [color, setColor] = useState(account?.color && account.type !== "card" ? account.color : "#10b981");
  const [ownerId, setOwnerId] = useState(account?.user_id ?? "");
  const [storageTypeId, setStorageTypeId] = useState(account?.storage_type_id ?? "");
  const [goalId, setGoalId] = useState(account?.goal_id ?? "");
  const [limit, setLimit] = useState(account?.credit_limit ? moneyInput(account.credit_limit) : "");
  const [grace, setGrace] = useState(account?.grace_day ?? 31);
  const [access, setAccess] = useState<AccountVisibility>(account?.visibility ?? "");
  const [pick, setPick] = useState<null | "access" | "grace" | "skin" | "owner" | "storage" | "goal">(null);
  const [newType, setNewType] = useState("");
  const [pendingMode, setPendingMode] = useState<Mode | null>(null);

  const effectiveStorage = storageTypeId || (mode === "savings" && !editing ? storageTypes[0]?.id ?? "" : "");
  const banks = useBanks();
  const bank = findBank(banks, card.bank);
  const skin = Object.values(BANK_SKINS).find((s) => s.bankId === (bank?.code ?? card.bank) && s.designId === card.design && s.id !== "default");
  const selectedGoal = goals.find((g) => g.id === goalId);
  const goalRow = (
    <Row onClick={() => setPick("goal")} title="Ціль" trailing={<Meta>{selectedGoal?.name ?? "Без цілі"}</Meta>} chevron />
  );

  // Закрити рахунок від родини може лише його власник.
  const canClose = role !== "child" && users.length > 1 && (!ownerId || ownerId === user?.id) && (!account || account.visibility !== undefined);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["accounts"] });
    queryClient.invalidateQueries({ queryKey: ["stats"] });
    if (account) {
      queryClient.invalidateQueries({ queryKey: ["account", account.id] });
    }
  };

  const save = useMutation({
    mutationFn: async () => {
      const data = {
        name: name.trim(),
        type: (mode === "savings" ? "piggy_bank" : mode) as Account["type"],
        currency,
        initial_balance: parseMinor(balance),
        storage_type_id: mode === "savings" ? effectiveStorage || null : null,
        goal_id: mode === "card" ? null : goalId || null,
        color: mode === "card" ? "#000000" : color,
        bank_name: mode === "card" ? card.bank : undefined,
        card_type: mode === "card" ? card.design : undefined,
        card_number: mode === "card" ? cardNumber : "",
        card_numbers: mode === "card" ? [...(cardNumber.length === 4 ? [cardNumber] : []), ...extraCards] : [],
        payment_system: mode === "card" ? paymentSystem : "",
        user_id: ownerId || undefined,
      };
      const saved = await (account ? updateAccountApi({ ...data, id: account.id }) : createAccountApi(data as unknown as AccountPayload));
      const newLimit = mode === "card" ? parseMinor(limit) : 0;
      const newGrace = newLimit ? grace : 0;
      // Новий рахунок уже є: через ліміт його не створюємо вдруге.
      if (newLimit !== (account?.credit_limit ?? 0) || newGrace !== (account?.grace_day ?? 0))
        await setAccountCreditApi(saved.id, newLimit, newGrace).catch(() => toast.error("Рахунок збережено, а кредитний ліміт — ні. Спробуйте змінити його ще раз"));
      if (canClose && access !== (account?.visibility ?? ""))
        await setAccountVisibilityApi(saved.id, access).catch(() => toast.error("Рахунок збережено, а доступ — ні. Спробуйте змінити його ще раз"));
      return saved;
    },
    onSuccess: (saved) => {
      toast.success(editing ? "Рахунок оновлено" : "Рахунок створено");
      refresh();
      onCreated?.(saved);
      onOpenChange(false);
    },
    onError: () => toast.error(editing ? "Не вдалося оновити рахунок" : "Не вдалося створити рахунок"),
  });

  const createType = useMutation({
    mutationFn: (typeName: string) =>
      createStorageTypeApi({ name: typeName, slug: typeName.toLowerCase().replace(/\s+/g, "_"), icon: "HiArchiveBox" }),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ["storageTypes"] });
      setStorageTypeId(created.id);
      setNewType("");
      setPick(null);
    },
    onError: () => toast.error("Не вдалося створити тип"),
  });

  const balanceOk = !Number.isNaN(parseDecimal(balance));
  const cardOk = mode !== "card" || cardNumber === "" || cardNumber.length === 4;
  const storageOk = mode !== "savings" || !!effectiveStorage;
  const valid = name.trim() !== "" && balanceOk && cardOk && storageOk;

  // Кнопка каже, чого бракує, а не просто сіріє.
  const saveLabel = !name.trim()
    ? "Введіть назву"
    : !balanceOk
      ? "Перевірте баланс"
      : !cardOk
        ? "Потрібні 4 цифри картки"
        : editing
          ? "Зберегти"
          : "Додати";

  const changeMode = (next: Mode) => {
    if (next === mode) return;
    // Зміна виду рахунка зі скарбнички, прив'язаної до цілі, відв'язує ціль
    if (editing && next === "card" && goalId) return setPendingMode(next);
    setMode(next);
  };

  const addMask = () => {
    const mask = newMask.replace(/\D/g, "").slice(0, 4);
    if (mask.length !== 4 || extraCards.includes(mask) || mask === cardNumber) return;
    setExtraCards([...extraCards, mask]);
    setNewMask("");
  };

  // Банки з кількома картками показуємо групами, решту одним списком.
  const offered = useMemo(
    () =>
      banks
        .filter((b) => !b.is_archived || b === bank)
        .map((b) => ({ bank: b, skins: Object.values(BANK_SKINS).filter((s) => s.bankId === b.code) })),
    [banks, bank],
  );
  const choose = (code: string, design: string) => {
    setCard({ bank: code, design });
    setPick(null);
  };
  const owner = users.find((u) => u.id === ownerId);
  const done = (
    <SheetTextButton type="button" $bold onClick={() => setPick(null)}>
      Готово
    </SheetTextButton>
  );

  return (
    <Sheet
      nested={nested}
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? "Змінити рахунок" : "Новий рахунок"}
      footer={
        <PrimaryButton type="button" disabled={!valid || save.isPending} onClick={() => save.mutate()}>
          {saveLabel}
        </PrimaryButton>
      }
    >
      <Segmented label="Вид рахунку" options={MODES} value={mode} onChange={changeMode} />

      <Section>
        <Group>
          <Row title="Назва" trailing={<RowInput aria-label="Назва рахунку" value={name} onChange={(e) => setName(e.target.value)} />} />
          {mode === "card" && (
            <Row
              onClick={synced ? undefined : () => setPick("skin")}
              leading={<BankTile bank={bank} />}
              title="Банк і вигляд"
              trailing={<Meta>{[bank?.name ?? (card.bank === OTHER ? "Інший банк" : card.bank), skin?.label].filter(Boolean).join(" · ")}</Meta>}
              chevron={!synced}
            />
          )}
          <Row
            title={editing ? "Початковий баланс" : "Баланс"}
            trailing={
              <RowInput
                aria-label="Баланс"
                inputMode="decimal"
                placeholder="0"
                disabled={synced}
                {...numberField(balance, setBalance, "signed")}
              />
            }
          />
        </Group>
        {synced && <Footnote>Рахунок синхронізується з банком: валюта, баланс і вигляд картки не змінюються вручну.</Footnote>}
      </Section>

      <Section caption="Валюта">
        <Segmented label="Валюта" options={CURRENCY_CHOICES} value={currency} onChange={synced ? () => undefined : setCurrency} />
      </Section>

      {mode === "card" && (
        <Section caption="Картка">
          <Group>
            <Row
              title="Цифри картки"
              trailing={
                <RowInput
                  aria-label="Останні цифри картки"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="0000"
                  value={cardNumber}
                  onChange={(e) => setCardNumber(e.target.value.replace(/\D/g, "").slice(0, 4))}
                />
              }
            />
            {extraCards.map((mask) => (
              <Row key={mask} title={`•••• ${mask}`} trailing={<Meta>Прибрати</Meta>} onClick={() => setExtraCards(extraCards.filter((m) => m !== mask))} />
            ))}
            <Row
              title="Ще номер"
              trailing={
                <RowInput
                  aria-label="Додатковий номер картки"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="0000"
                  value={newMask}
                  onChange={(e) => setNewMask(e.target.value.replace(/\D/g, "").slice(0, 4))}
                  onBlur={addMask}
                  onKeyDown={(e) => e.key === "Enter" && addMask()}
                />
              }
            />
          </Group>
          <Footnote>Додаткові номери — для Apple Pay, Google Pay та токенів: так операції розпізнаються за карткою.</Footnote>
          <div style={{ marginTop: 12 }}>
            <Segmented label="Платіжна система" options={PAYMENTS} value={paymentSystem} onChange={setPaymentSystem} />
          </div>
        </Section>
      )}

      {mode === "card" && (
        <Section caption="Кредитна картка">
          <Group>
            <Row
              title="Кредитний ліміт"
              trailing={<RowInput aria-label="Кредитний ліміт" inputMode="decimal" placeholder="Немає" {...numberField(limit, setLimit)} />}
            />
            {parseMinor(limit) > 0 && <Row onClick={() => setPick("grace")} title="Без відсотків" trailing={<Meta>{graceLabel(grace)}</Meta>} chevron />}
          </Group>
          {parseMinor(limit) > 0 && (
            <Footnote>{synced ? "Банк рахує ліміт у балансі, тож борг побачите на екрані рахунку." : "Борг на картці пишіть балансом із мінусом."}</Footnote>
          )}
        </Section>
      )}

      {mode === "cash" && (
        <Section caption="Колір">
          <ColorSwatches color={color} onChange={setColor} />
        </Section>
      )}

      {mode === "cash" && (goalId || goals.length > 0) && (
        <Section>
          <Group>{goalRow}</Group>
          <Footnote>{GOAL_NOTE}</Footnote>
        </Section>
      )}

      {mode === "savings" && (
        <Section caption="Накопичення">
          <Group>
            <Row
              onClick={() => setPick("storage")}
              title="Тип сховища"
              trailing={<Meta>{storageTypes.find((t) => t.id === effectiveStorage)?.name ?? "Оберіть"}</Meta>}
              chevron
            />
            {goalRow}
          </Group>
          <Footnote>{GOAL_NOTE}</Footnote>
        </Section>
      )}

      {role !== "child" && users.length > 1 && (
        <Section>
          <Group>
            <Row onClick={() => setPick("owner")} title="Власник" trailing={<Meta>{owner?.name ?? "Я"}</Meta>} chevron />
            {canClose && <Row onClick={() => setPick("access")} title="Хто бачить" trailing={<Meta>{ACCESS.find((a) => a.value === access)?.label}</Meta>} chevron />}
          </Group>
        </Section>
      )}

      {/* Вибір вигляду картки */}
      <Sheet nested open={pick === "skin"} onOpenChange={(o) => !o && setPick(null)} title="Банк і вигляд" hideCancel trailing={done}>
        {offered
          .filter((o) => o.skins.length > 0)
          .map(({ bank: b, skins }) => (
            <Section key={b.id} caption={b.name}>
              <Group>
                {skins.map((s) => (
                  <Row key={s.id} onClick={() => choose(b.code, s.designId)} leading={<BankTile bank={b} />} title={s.label} trailing={skin?.id === s.id ? <Check /> : undefined} />
                ))}
              </Group>
            </Section>
          ))}
        <Section caption="Інші банки">
          <Group>
            {offered
              .filter((o) => o.skins.length === 0)
              .map(({ bank: b }) => (
                <Row key={b.id} onClick={() => choose(b.code, "default")} leading={<BankTile bank={b} />} title={b.name} trailing={bank === b ? <Check /> : undefined} />
              ))}
            <Row onClick={() => choose(OTHER, "default")} leading={<BankTile />} title="Інший банк" trailing={card.bank === OTHER ? <Check /> : undefined} />
          </Group>
        </Section>
      </Sheet>

      {/* Власник */}
      <Sheet nested open={pick === "owner"} onOpenChange={(o) => !o && setPick(null)} title="Власник" hideCancel trailing={done}>
        <Group>
          {users.map((u) => (
            <Row
              key={u.id}
              onClick={() => {
                setOwnerId(u.id);
                setPick(null);
              }}
              title={u.name}
              trailing={(ownerId || "") === u.id ? <Check /> : undefined}
            />
          ))}
        </Group>
      </Sheet>

      <Sheet nested open={pick === "access"} onOpenChange={(o) => !o && setPick(null)} title="Хто бачить" hideCancel trailing={done}>
        <Group>
          {ACCESS.map((a) => (
            <Row
              key={a.value}
              onClick={() => {
                setAccess(a.value);
                setPick(null);
              }}
              title={a.label}
              subtitle={a.text}
              trailing={access === a.value ? <Check /> : undefined}
            />
          ))}
        </Group>
      </Sheet>

      {/* Тип сховища */}
      <Sheet nested open={pick === "storage"} onOpenChange={(o) => !o && setPick(null)} title="Тип сховища" hideCancel trailing={done}>
        <Group>
          {storageTypes.map((t) => (
            <Row
              key={t.id}
              onClick={() => {
                setStorageTypeId(t.id);
                setPick(null);
              }}
              title={t.name}
              trailing={effectiveStorage === t.id ? <Check /> : undefined}
            />
          ))}
        </Group>
        <Section caption="Новий тип">
          <Group>
            <Row
              title="Назва"
              trailing={
                <RowInput
                  aria-label="Назва нового типу сховища"
                  value={newType}
                  onChange={(e) => setNewType(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && newType.trim() && createType.mutate(newType.trim())}
                />
              }
            />
            <Row onClick={newType.trim() ? () => createType.mutate(newType.trim()) : undefined} title="Створити тип" />
          </Group>
        </Section>
      </Sheet>

      {/* Ціль */}
      <Sheet nested open={pick === "goal"} onOpenChange={(o) => !o && setPick(null)} title="Ціль" hideCancel trailing={done}>
        <Group>
          <Row
            onClick={() => {
              setGoalId("");
              setPick(null);
            }}
            title="Без цілі"
            trailing={!goalId ? <Check /> : undefined}
          />
          {goals
            .filter((g) => g.status === "active" || g.id === goalId)
            .map((g) => (
              <Row
                key={g.id}
                onClick={() => {
                  setGoalId(g.id);
                  setPick(null);
                }}
                title={g.name}
                trailing={goalId === g.id ? <Check /> : undefined}
              />
            ))}
        </Group>
      </Sheet>

      <ConfirmSheet
        open={pick === "grace"}
        onOpenChange={(o) => !o && setPick(null)}
        message="До якого дня повернути витрати місяця, щоб не платити відсотків"
        actions={GRACE.map((day) => ({ label: day === grace ? `✓ ${graceLabel(day)}` : graceLabel(day), onSelect: () => setGrace(day) }))}
      />

      <ConfirmSheet
        open={!!pendingMode}
        onOpenChange={(o) => !o && setPendingMode(null)}
        message={`Рахунок буде відв'язано від цілі «${selectedGoal?.name ?? ""}». Продовжити?`}
        actions={[
          {
            label: "Відв'язати й змінити вид",
            destructive: true,
            onSelect: () => {
              if (pendingMode) setMode(pendingMode);
              setGoalId("");
              setPendingMode(null);
            },
          },
        ]}
      />
    </Sheet>
  );
}
