import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { isToday, isYesterday } from "date-fns";
import toast from "react-hot-toast";
import { HiOutlineComputerDesktop, HiOutlineDevicePhoneMobile, HiOutlineFingerPrint } from "react-icons/hi2";

import { useBiometrics } from "../../../hooks/useBiometrics";
import { usePrepared } from "../../../hooks/usePrepared";
import {
  beginPasskeyApi,
  finishPasskeyApi,
  getPasskeysApi,
  removePasskeyApi,
  type Passkey,
} from "../../../services/apiPasskeys";
import { readLock, saveLock, type LockAfter } from "../../../utils/appLock";
import { formatDate } from "../../../utils/helpers";
import {
  biometricName,
  clearHint,
  createPasskey,
  forgetInKeychain,
  hintFor,
  isCancelled,
  saveHint,
} from "../../../utils/passkey";
import { ConfirmSheet } from "../../../mobile/ui/ConfirmSheet";
import { Footnote, Switch } from "../../../mobile/ui/Field";
import { Group, Row, Section } from "../../../mobile/ui/Group";
import { Segmented } from "../../../mobile/ui/Segmented";
import { Tile } from "../../../mobile/ui/Tile";
import { errorText } from "./family";

// Face ID замість пароля: вмикається на кожному пристрої один раз. Тут же —
// чи питати його щоразу, коли застосунок відкривають після перерви.

const KEYS = ["passkeys"];

const LOCK: { value: LockAfter; label: string }[] = [
  { value: "off", label: "Ніколи" },
  { value: "0", label: "Щоразу" },
  { value: "5", label: "5 хв" },
  { value: "15", label: "15 хв" },
];

function lastUsed({ last_used_at, created_at }: Passkey) {
  const day = (at: number) => (isToday(at) ? "сьогодні" : isYesterday(at) ? "вчора" : formatDate(at));
  return last_used_at ? `Останній вхід: ${day(last_used_at)}` : `Увімкнено: ${day(created_at)}`;
}

export function PasskeySection() {
  const userId = localStorage.getItem("user_id") ?? "";
  const queryClient = useQueryClient();
  const biometrics = useBiometrics();
  const [here, setHere] = useState(() => hintFor(userId)?.ids ?? []);
  const [lock, setLock] = useState(() => readLock(userId));
  const [removing, setRemoving] = useState<Passkey[] | null>(null);
  const { data: keys } = useQuery({ queryKey: KEYS, queryFn: getPasskeysApi });

  // Ключ могли вимкнути з іншого пристрою: вірити самій памʼятці не можна.
  const mine = keys ? keys.filter((key) => here.includes(key.id)) : null;
  const on = mine ? mine.length > 0 : here.length > 0;
  const others = keys?.filter((key) => !here.includes(key.id)) ?? [];

  const { take, prepare } = usePrepared(beginPasskeyApi, biometrics === true && !on);
  const name = biometricName();
  const withName = name ? `з ${name}` : "за біометрією";

  const remember = (ids: string[]) => {
    saveHint(userId, ids);
    setHere(ids);
    toast.success(`Тепер можна входити ${withName}`);
  };

  const enable = useMutation({
    mutationFn: async () => {
      const prepared = take();
      const { options, session_id } = prepared instanceof Promise ? await prepared : prepared;
      return finishPasskeyApi(session_id, await createPasskey(options));
    },
    onSuccess: (key) => {
      remember([key.id]);
      void queryClient.invalidateQueries({ queryKey: KEYS });
    },
    onError: (error) => {
      void prepare();
      // Ключ уже тут: приїхав з іншого пристрою через iCloud чи Google.
      if (error.name === "InvalidStateError" && keys?.length) {
        const shared = keys.filter((key) => key.synced);
        return remember((shared.length ? shared : keys).map((key) => key.id));
      }
      if (isCancelled(error)) return;
      console.error("Passkey setup failed:", error);
      toast.error(
        isAxiosError(error) ? errorText(error, "Не вдалося ввімкнути. Спробуйте ще раз.") : "Пристрій не дав створити ключ. Перевірте, чи ввімкнено на ньому код блокування.",
      );
    },
  });

  const remove = useMutation({
    mutationFn: async (list: Passkey[]) => {
      for (const key of list) await removePasskeyApi(key.id);
    },
    onSuccess: (_, list) => {
      list.forEach((key) => forgetInKeychain(key.id));
      if (list.some((key) => here.includes(key.id))) {
        clearHint();
        saveLock(userId, "off");
        setHere([]);
        setLock("off");
      }
      toast.success("Вимкнено");
    },
    onError: (error) => toast.error(errorText(error, "Не вдалося вимкнути")),
    onSettled: () => queryClient.invalidateQueries({ queryKey: KEYS }),
  });

  if (!biometrics && !keys?.length) return null;

  const busy = enable.isPending || remove.isPending || !keys;
  const synced = removing?.some((key) => key.synced);

  return (
    <>
      {biometrics && (
        <Section caption="Вхід без пароля">
          <Group>
            <Row
              leading={<Tile icon={<HiOutlineFingerPrint size={18} />} tint="gray" size={30} />}
              title={`Входити ${withName}`}
              subtitle="Пароль лишається запасним"
              wrapSubtitle
              trailing={
                <Switch
                  label={`Входити ${withName}`}
                  checked={on}
                  disabled={busy}
                  onChange={(next) => (next ? enable.mutate() : setRemoving(mine))}
                />
              }
            />
          </Group>
        </Section>
      )}

      {biometrics && on && (
        <Section caption={`Питати ${name ?? "біометрію"} після перерви`}>
          <Segmented
            label={`Питати ${name ?? "біометрію"} після перерви`}
            options={LOCK}
            value={lock}
            onChange={(after) => {
              saveLock(userId, after);
              setLock(after);
            }}
          />
          <Footnote>Щоб ніхто не побачив ваших грошей, якщо телефон лежить розблокований.</Footnote>
        </Section>
      )}

      {others.length > 0 && (
        <Section caption={on ? "Де ще ввімкнено" : "Де ввімкнено"}>
          <Group>
            {others.map((key) => (
              <Row
                key={key.id}
                onClick={() => setRemoving([key])}
                leading={
                  <Tile
                    icon={/iPhone|Android/.test(key.device) ? <HiOutlineDevicePhoneMobile size={18} /> : <HiOutlineComputerDesktop size={18} />}
                    tint="gray"
                    size={30}
                  />
                }
                title={key.device || "Раніше доданий ключ"}
                subtitle={lastUsed(key)}
                chevron
              />
            ))}
          </Group>
        </Section>
      )}

      <ConfirmSheet
        open={!!removing?.length}
        onOpenChange={(open) => !open && setRemoving(null)}
        message={
          synced
            ? "Вимкнути вхід без пароля? Цей ключ спільний для ваших пристроїв з одним акаунтом Apple чи Google, тож вимкнеться на всіх."
            : "Вимкнути вхід без пароля? Далі тут потрібні будуть email і пароль."
        }
        actions={[{ label: "Вимкнути", destructive: true, onSelect: () => removing && remove.mutate(removing) }]}
      />
    </>
  );
}
