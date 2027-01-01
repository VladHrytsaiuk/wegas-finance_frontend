import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import toast from "react-hot-toast";

import { useSettings } from "../../../context/SettingsContext";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { eraseTrashApi, getTrashApi, restoreTrashApi, type TrashItem, type TrashKind } from "../../../services/apiTrash";
import { plural } from "../../../mobile/plural";
import { ConfirmSheet } from "../../../mobile/ui/ConfirmSheet";
import { Empty } from "../../../mobile/ui/Empty";
import { Footnote } from "../../../mobile/ui/Field";
import { Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { ScreenState } from "../../../mobile/ui/Loader";
import { NavButton } from "../../../mobile/ui/NavBar";
import { formatMoney } from "../../../utils/helpers";
import { balanceText } from "../../../utils/privacy";
import { SettingsScreen } from "./SettingsScreen";

// Кошик: видалене за останні 30 днів. Дотик до запису — повернути або стерти назавжди.

const KIND: Record<TrashKind, string> = {
  transaction: "Операція",
  account: "Рахунок",
  goal: "Ціль",
  asset: "Актив",
  wish: "Бажання",
  list: "Список покупок",
  template: "Шаблон",
  reminder: "Нагадування",
  receipt: "Чек",
  loan: "Кредит",
  book: "Книжка",
};

const nameOf = (item: TrashItem) => item.title || KIND[item.kind] || "Запис";

const errorText = (err: unknown, fallback: string) =>
  (isAxiosError<{ error?: string }>(err) && [404, 409].includes(err.response?.status ?? 0) && err.response?.data?.error) || fallback;

export default function MobileTrash() {
  usePageTitle("Кошик");
  const queryClient = useQueryClient();
  const { language } = useSettings();
  const [target, setTarget] = useState<TrashItem | null>(null);
  const [erasing, setErasing] = useState<TrashItem | "all" | null>(null);

  const { data: items, isLoading } = useQuery({ queryKey: ["trash"], queryFn: getTrashApi });
  // Повернута операція змінює баланси, борги й статистику: перечитуємо все.
  const refresh = () => queryClient.invalidateQueries();

  const restore = useMutation({
    mutationFn: (item: TrashItem) => restoreTrashApi(item.id),
    onSuccess: (_, item) => toast.success(`Повернуто: ${nameOf(item)}`),
    onError: (err) => toast.error(errorText(err, "Не вдалося повернути")),
    onSettled: refresh,
  });
  const erase = useMutation({
    mutationFn: (what: TrashItem | "all") => eraseTrashApi(what === "all" ? undefined : what.id),
    onSuccess: () => toast.success("Стерто"),
    onError: (err) => toast.error(errorText(err, "Не вдалося стерти")),
    onSettled: refresh,
  });
  const busy = restore.isPending || erase.isPending;

  const amountOf = (item: TrashItem) => {
    if (!item.amount) return undefined;
    const text = formatMoney(Math.abs(item.amount), item.currency || "UAH", language);
    return <Meta>{item.kind === "account" ? balanceText(text) : text}</Meta>;
  };

  return (
    <SettingsScreen
      title="Кошик"
      trailing={
        items && items.length > 1 ? (
          <NavButton type="button" disabled={busy} onClick={() => setErasing("all")}>
            Очистити
          </NavButton>
        ) : undefined
      }
    >
      {isLoading ? (
        <ScreenState loading />
      ) : items === null ? (
        <Empty pose="tykho" title="Кошик скоро буде">Сервер ще на старій версії. Після оновлення він запрацює сам.</Empty>
      ) : !items ? (
        <ScreenState>Не вдалося завантажити кошик.</ScreenState>
      ) : items.length === 0 ? (
        <Empty pose="tykho" title="Кошик порожній">Видалене лежатиме тут 30 днів.</Empty>
      ) : (
        <Section>
          <Group>
            {items.map((item) => (
              <Row
                key={item.id}
                onClick={busy ? undefined : () => setTarget(item)}
                title={nameOf(item)}
                subtitle={`${KIND[item.kind] ?? "Запис"} · ще ${item.days_left} ${plural(item.days_left, "день", "дні", "днів")}`}
                trailing={amountOf(item)}
              />
            ))}
          </Group>
          <Footnote>Тут лише те, що видалили ви. Через 30 днів воно стирається.</Footnote>
        </Section>
      )}

      <ConfirmSheet
        open={!!target}
        onOpenChange={(open) => !open && setTarget(null)}
        message={target ? nameOf(target) : ""}
        actions={[
          { label: "Повернути", onSelect: () => target && restore.mutate(target) },
          { label: "Стерти назавжди", destructive: true, onSelect: () => setErasing(target) },
        ]}
      />
      <ConfirmSheet
        open={!!erasing}
        onOpenChange={(open) => !open && setErasing(null)}
        message={erasing === "all" ? "Стерти все з кошика? Повернути вже не вийде." : `Стерти «${erasing ? nameOf(erasing) : ""}»? Повернути вже не вийде.`}
        actions={[{ label: "Стерти назавжди", destructive: true, onSelect: () => erasing && erase.mutate(erasing) }]}
      />
    </SettingsScreen>
  );
}
