import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { HiOutlineKey } from "react-icons/hi2";

import { usePageTitle } from "../../../hooks/usePageTitle";
import { ConfirmSheet } from "../../../mobile/ui/ConfirmSheet";
import { Empty } from "../../../mobile/ui/Empty";
import { Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { ScreenState } from "../../../mobile/ui/Loader";
import { ActionButton } from "../../../mobile/ui/Page";
import { Tile } from "../../../mobile/ui/Tile";
import { createPhoneKeyApi, deletePhoneKeyApi, getPhoneApi, phoneUrl, type PhoneKey } from "../../../services/apiPhone";
import { copyText } from "../../../utils/copyText";
import { deviceName } from "../../../utils/device";
import { formatDate } from "../../../utils/helpers";
import { SettingsScreen } from "./SettingsScreen";
import { Steps } from "./Steps";
import { errorText } from "./family";
import source from "./widget.scriptable.txt?raw";

// Віджет для iPhone: сайт власного зробити не може, тож його малює застосунок Scriptable.

const TITLE = "Віджет на екрані";
const script = (secret: string) =>
  source.replace("__URL__", phoneUrl("widget")).replace("__KEY__", secret).replace("__SITE__", window.location.origin);

export default function MobileWidget() {
  usePageTitle(TITLE);
  const queryClient = useQueryClient();
  const [secret, setSecret] = useState("");
  const [removing, setRemoving] = useState<PhoneKey | null>(null);
  const { data: state, isLoading, isError, refetch } = useQuery({ queryKey: ["phone"], queryFn: getPhoneApi });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["phone"] });

  const create = useMutation({
    mutationFn: () => createPhoneKeyApi("widget", `Віджет, ${deviceName()}`),
    onSuccess: (made) => setSecret(made.secret),
    onError: (error) => toast.error(errorText(error, "Не вдалося підготувати скрипт")),
    onSettled: refresh,
  });
  const remove = useMutation({ mutationFn: deletePhoneKeyApi, onError: () => toast.error("Не вдалося видалити"), onSettled: refresh });

  const keys = state?.keys.filter((k) => k.kind === "widget") ?? [];

  return (
    <SettingsScreen title={TITLE} backLabel="Інтеграції" backTo="/settings/integrations">
      {isLoading ? (
        <ScreenState loading />
      ) : isError ? (
        <Empty pose="pomylka" title="Не вдалося завантажити" action={{ label: "Спробувати ще раз", onClick: () => void refetch() }}>
          Перевірте звʼязок і спробуйте ще раз.
        </Empty>
      ) : !state ? (
        <Empty pose="kava" title="Ще трохи">
          Віджет запрацює після оновлення сервера.
        </Empty>
      ) : (
        <>
          <Steps
            title="Для iPhone та iPad"
            steps={[
              <>
                Встановіть з App Store безкоштовний застосунок <b translate="no">Scriptable</b>.
              </>,
              <>Підготуйте скрипт кнопкою нижче й скопіюйте його.</>,
              <>
                У <b translate="no">Scriptable</b> натисніть «+», вставте скрипт і назвіть його WEGAS.
              </>,
              <>
                Утримуйте палець на головному екрані, додайте віджет <b translate="no">Scriptable</b>, малий або середній. Натисніть на нього й виберіть скрипт WEGAS.
              </>,
            ]}
            note="Показує витрати за сьогодні й місяць, найтісніші бюджети та найближчий платіж. На екран блокування додається так само. iPhone сам вирішує, коли оновити віджет, зазвичай кілька разів на годину."
          >
            {/* Копіювання має йти просто за дотиком: після запиту iPhone його вже не дозволяє. */}
            {secret ? (
              <ActionButton $primary onClick={() => void copyText(script(secret), "Скрипт скопійовано")}>
                Скопіювати скрипт
              </ActionButton>
            ) : (
              <ActionButton $primary disabled={create.isPending} onClick={() => create.mutate()}>
                {create.isPending ? "Готуємо…" : "Підготувати скрипт"}
              </ActionButton>
            )}
          </Steps>

          <Section title="Для Android">
            <Group>
              <Row title="Поки немає" subtitle="Android дозволяє віджети лише встановленим застосункам, а WEGAS працює як сайт" wrapSubtitle />
            </Group>
          </Section>

          {keys.length > 0 && (
            <Section title="Підключені віджети">
              <Group>
                {keys.map((key) => (
                  <Row
                    key={key.id}
                    onClick={() => setRemoving(key)}
                    leading={<Tile icon={<HiOutlineKey size={18} />} tint="gray" size={30} />}
                    title={key.name}
                    subtitle={key.last_used_at ? `Оновлювався ${formatDate(key.last_used_at)}` : `Створено ${formatDate(key.created_at)}`}
                    trailing={<Meta translate="no">…{key.tail}</Meta>}
                    chevron
                  />
                ))}
              </Group>
            </Section>
          )}
        </>
      )}
      <ConfirmSheet
        open={!!removing}
        onOpenChange={(open) => !open && setRemoving(null)}
        message={`Відключити «${removing?.name}»? Віджет перестане оновлюватися.`}
        actions={[
          {
            label: "Відключити",
            destructive: true,
            onSelect: () => {
              if (!removing) return;
              if (secret.endsWith(removing.tail)) setSecret("");
              remove.mutate(removing.id);
            },
          },
        ]}
      />
    </SettingsScreen>
  );
}
