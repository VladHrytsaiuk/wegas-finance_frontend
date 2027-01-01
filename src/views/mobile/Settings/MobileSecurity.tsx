import { Suspense, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { HiOutlineDevicePhoneMobile, HiOutlineKey, HiOutlineTrash } from "react-icons/hi2";

import { usePageTitle } from "../../../hooks/usePageTitle";
import { getTwoFactorApi } from "../../../services/apiAuth";
import { changePasswordApi, getMeApi, getUsersApi } from "../../../services/apiUsers";
import { lazyPage } from "../../../utils/lazyPage";
import { Footnote, RowInput } from "../../../mobile/ui/Field";
import { Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { Tile } from "../../../mobile/ui/Tile";
import { MIN_PASSWORD, errorText } from "./family";
import { DeleteAccountSheet, DeletionNotice } from "./DeleteAccount";
import { PasskeySection } from "./PasskeySection";
import { SettingsScreen } from "./SettingsScreen";

// Безпека: пароль, вхід із кодом і вхід із Face ID. ПІН вимкнено (рішення Vlad).

const TwoFactorSheet = lazyPage(() => import("./TwoFactorSheet"));

function PasswordSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");

  const { mutate, isPending } = useMutation({
    mutationFn: changePasswordApi,
    onSuccess: () => {
      toast.success("Пароль змінено");
      setOldPassword("");
      setNewPassword("");
      setConfirm("");
      onOpenChange(false);
    },
    onError: (err) => toast.error(errorText(err, "Не вдалося змінити пароль")),
  });

  const submit = () => {
    if (newPassword !== confirm) return void toast.error("Паролі не збігаються");
    if (newPassword.length < MIN_PASSWORD) return void toast.error(`Пароль закороткий (мінімум ${MIN_PASSWORD} символів)`);
    mutate({ old_password: oldPassword, new_password: newPassword });
  };

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title="Зміна пароля"
      footer={
        <PrimaryButton type="button" disabled={isPending || !oldPassword || !newPassword || !confirm} onClick={submit}>
          Змінити пароль
        </PrimaryButton>
      }
    >
      <Section>
        <Group>
          <Row
            title="Поточний"
            trailing={
              <RowInput
                type="password"
                aria-label="Поточний пароль"
                autoComplete="current-password"
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
              />
            }
          />
          <Row
            title="Новий"
            trailing={
              <RowInput
                type="password"
                aria-label="Новий пароль"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            }
          />
          <Row
            title="Ще раз"
            trailing={
              <RowInput
                type="password"
                aria-label="Повторіть новий пароль"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            }
          />
        </Group>
        <Footnote>Мінімум {MIN_PASSWORD} символів.</Footnote>
      </Section>
    </Sheet>
  );
}

export default function MobileSecurity() {
  usePageTitle("Безпека");
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState(false);
  const { data: twoFactor } = useQuery({ queryKey: ["two-factor"], queryFn: getTwoFactorApi });
  const [deleting, setDeleting] = useState(false);
  const { data: me } = useQuery({ queryKey: ["me"], queryFn: getMeApi });
  const { data: users } = useQuery({ queryKey: ["users"], queryFn: getUsersApi });
  const inFamily = Array.isArray(users) && users.length > 1;

  return (
    <SettingsScreen title="Безпека">
      <Group>
        <Row
          onClick={() => setOpen(true)}
          leading={<Tile icon={<HiOutlineKey size={18} />} tint="gray" size={30} />}
          title="Змінити пароль"
          chevron
        />
        <Row
          onClick={() => setCode(true)}
          disabled={!twoFactor}
          leading={<Tile icon={<HiOutlineDevicePhoneMobile size={18} />} tint="gray" size={30} />}
          title="Вхід із кодом"
          subtitle={
            twoFactor?.enabled
              ? `Крім пароля — код із телефона. Резервних кодів: ${twoFactor.recovery_left}`
              : "Крім пароля питатимемо код із телефона"
          }
          wrapSubtitle
          trailing={twoFactor && <Meta>{twoFactor.enabled ? "увімкнено" : "вимкнено"}</Meta>}
          chevron
        />
      </Group>
      <PasskeySection />
      <DeletionNotice me={me} />
      {/* Дитину з родини вилучає дорослий; старий сервер поля delete_at не має. */}
      {me?.delete_at === 0 && !(inFamily && me.role_id === "child") && (
        <Group>
          <Row
            onClick={() => setDeleting(true)}
            leading={<Tile icon={<HiOutlineTrash size={18} />} tint="gray" size={30} />}
            title={<span style={{ color: "var(--m-danger)" }}>Видалити акаунт</span>}
          />
        </Group>
      )}
      {deleting && <DeleteAccountSheet inFamily={inFamily} onClose={() => setDeleting(false)} />}
      <PasswordSheet open={open} onOpenChange={setOpen} />
      <Suspense fallback={null}>{code && twoFactor && <TwoFactorSheet enabled={twoFactor.enabled} onClose={() => setCode(false)} />}</Suspense>
    </SettingsScreen>
  );
}
