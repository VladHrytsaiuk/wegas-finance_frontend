import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { addMonths, format } from "date-fns";
import { uk } from "date-fns/locale";
import toast from "react-hot-toast";
import styled from "styled-components";
import { HiOutlineArrowTopRightOnSquare, HiOutlinePause } from "react-icons/hi2";

import {
  deleteGoalApi,
  getGoalApi,
  updateGoalApi,
  type GoalWithDoneStatus,
} from "../../../services/apiGoals";
import { useSettings } from "../../../context/SettingsContext";
import { useUserRole } from "../../../hooks/useUserRole";
import { formatMoney, getUploadedFileUrl } from "../../../utils/helpers";
import { balanceText, useAmountsHidden } from "../../../utils/privacy";
import { safeExternalUrl } from "../../../utils/safeUrl";
import { AccountTile } from "../../../mobile/accountTile";
import { RowInput, TextAction } from "../../../mobile/ui/Field";
import { Section, Group, Row, Amount, Meta } from "../../../mobile/ui/Group";
import { ScreenState } from "../../../mobile/ui/Loader";
import { MoreMenu } from "../../../mobile/ui/MoreMenu";
import { deleteIcon, editIcon } from "../../../mobile/ui/menuIcons";
import { NavBar } from "../../../mobile/ui/NavBar";
import {
  ConfirmSheet,
  type ConfirmAction,
} from "../../../mobile/ui/ConfirmSheet";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { PhotoViewer } from "../../../mobile/ui/PhotoViewer";
import { Tile } from "../../../mobile/ui/Tile";
import { AddSheet } from "../AddSheet/AddSheet";
import { emptyInitial } from "../AddSheet/editState";
import { minorToInput } from "../AddSheet/items";
import { markCelebrated, wasCelebrated } from "./celebrated";
import { GoalAccountSheet } from "./GoalAccountSheet";
import { GoalFormSheet } from "./GoalFormSheet";
import { GoalReached } from "./GoalReached";
import { goalStats } from "./goals";
import { daysText } from "../../../mobile/plural";
import {
  ActionButton,
  Actions,
  Body,
  DetailHero,
  Note,
  Page,
  ProgressBar,
} from "../../../mobile/ui/Page";

// Ціль: прогрес, прогноз, рахунки-джерела, опис, фото й дії старих GoalCard /
// GoalDetails (пауза, змінити, видалити, продовжити термін).

const Photo = styled.button`
  width: 100%;
  padding: 0;
  border: none;
  border-radius: var(--m-radius-card);
  overflow: hidden;
  cursor: zoom-in;

  img {
    display: block;
    width: 100%;
    max-height: 220px;
    object-fit: cover;
  }
`;

const Progress = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const Line = styled.span`
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 2px 12px;
`;

const FORECAST: Record<string, string> = {
  on_track: "Встигаєте",
  behind: "Відстаєте",
  no_data: "Мало даних",
};

export default function MobileGoal() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { language } = useSettings();
  const { user: me } = useUserRole();
  useAmountsHidden();
  const [editing, setEditing] = useState(false);
  const [extending, setExtending] = useState(false);
  const [newDeadline, setNewDeadline] = useState(() =>
    format(addMonths(new Date(), 1), "yyyy-MM-dd"),
  );
  const [confirm, setConfirm] = useState<null | {
    message: string;
    actions: ConfirmAction[];
  }>(null);
  const [viewer, setViewer] = useState(false);
  // З Огляду («Відкласти») приходять уже з наміром поповнити.
  const location = useLocation();
  const from = location.state as { topUp?: boolean; party?: boolean } | null;
  const [toppingUp, setToppingUp] = useState(!!from?.topUp);
  const [taking, setTaking] = useState(false);
  const [creating, setCreating] = useState(false);
  const [party, setParty] = useState(!!from?.party);
  const [linking, setLinking] = useState(false);

  const {
    data: goal,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["goal", id],
    queryFn: () => getGoalApi(id) as Promise<GoalWithDoneStatus>,
    enabled: !!id,
  });

  // Свято — коли ціль закрилась просто зараз або за порадою Гасика з Огляду. Давно
  // закриті відкриваються тихо.
  const reached = goal && goalStats(goal).isCompleted;
  const collecting = useRef("");
  useEffect(() => {
    if (reached === false) collecting.current = id;
    else if (reached && collecting.current === id && !wasCelebrated(id)) setParty(true);
  }, [reached, id]);
  useEffect(() => {
    if (party) markCelebrated(id);
  }, [party, id]);
  // Після перезавантаження сторінки поповнення саме не відкривається.
  useEffect(() => {
    if (location.state) navigate(".", { replace: true, state: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["goal", id] });
    queryClient.invalidateQueries({ queryKey: ["goals"] });
  };
  const update = useMutation({
    // Лише змінені поля: бекенд тепер не чіпає те, чого немає в запиті.
    mutationFn: (changes: Record<string, unknown>) =>
      updateGoalApi({ id, ...changes }),
    onSuccess: () => {
      toast.success("Ціль оновлено");
      setExtending(false);
      refresh();
    },
    onError: () => toast.error("Не вдалося оновити ціль"),
  });
  const remove = useMutation({
    mutationFn: () => deleteGoalApi(id),
    onSuccess: () => {
      toast.success("Ціль видалено");
      queryClient.invalidateQueries({ queryKey: ["goals"] });
      queryClient.invalidateQueries({ queryKey: ["accounts"] });
      navigate("/goals", { replace: true });
    },
    onError: () => toast.error("Не вдалося видалити ціль"),
  });

  const back = () =>
    window.history.length > 1 ? navigate(-1) : navigate("/goals");

  if (isLoading) {
    return (
      <Page>
        <NavBar backLabel="Цілі" onBack={back} />
        <ScreenState loading detail />
      </Page>
    );
  }
  if (isError || !goal) {
    return (
      <Page>
        <NavBar backLabel="Цілі" onBack={back} />
        <ScreenState>Ціль не знайдено</ScreenState>
      </Page>
    );
  }

  const stats = goalStats(goal);
  const money = (minor: number, cur: string = goal.currency) =>
    balanceText(formatMoney(minor, cur, language));
  const photo = getUploadedFileUrl(goal.photo_url);
  const link = safeExternalUrl(goal.external_link);
  const accounts = goal.accounts ?? [];
  const accountsTotal = accounts.reduce((sum, a) => sum + (a.balance || 0), 0);
  const canEdit = !goal.user_id || goal.user_id === me?.id;
  // Досягнуту ціль нема сенсу ставити на паузу — лише зняти з неї.
  const canPause =
    goal.status === "paused" || (goal.status === "active" && !stats.isCompleted);
  // Гроші на ціль — це переказ на її рахунок; банківський рахунок поповнює лише банк.
  const topUpAccount = accounts.find((a) => !a.is_synced && !a.is_archived && !a.closed);
  const canTopUp = !!topUpAccount && !stats.isCompleted && !stats.isPaused;
  // Закрита ціль: гроші йдуть з її рахунку туди, звідки платитимуть за покупку.
  const takeFrom = stats.isCompleted ? accounts.find((a) => !a.is_synced && !a.is_archived && !a.closed && (a.balance ?? 0) > 0) : undefined;
  const take = () => {
    setParty(false);
    // Без цієї позначки ціль, з якої забрали гроші, знову вважалася б незібраною.
    if (canEdit && goal.status === "active") updateGoalApi({ id, status: "reached" }).then(refresh, () => undefined);
    setTaking(true);
  };
  const canExtend = stats.isOverdue || goal.status === "failed";
  const statusText = stats.isCompleted
    ? "Ціль досягнута"
    : stats.isPaused
      ? "На паузі"
      : goal.status === "failed" || stats.isOverdue
        ? "Дедлайн минув"
        : "Активна";

  return (
    <Page>
      <NavBar
        backLabel="Цілі"
        onBack={back}
        trailing={
          canEdit && (
            <MoreMenu
              label="Дії з ціллю"
              disabled={remove.isPending}
              actions={[
                { label: "Змінити", icon: editIcon, onSelect: () => setEditing(true) },
                ...(canPause && !stats.isPaused
                  ? [{ label: "Поставити на паузу", icon: <HiOutlinePause size={20} aria-hidden="true" />, onSelect: () => update.mutate({ status: "paused" }) }]
                  : []),
                {
                  label: "Видалити ціль",
                  icon: deleteIcon,
                  destructive: true,
                  confirm: "Ціль буде видалено. Прив'язані рахунки залишаться.",
                  onSelect: () => remove.mutate(),
                },
              ]}
            />
          )
        }
      />
      <Body>
        {photo && (
          <Photo
            type="button"
            aria-label="Фото цілі"
            onClick={() => setViewer(true)}
          >
            <img src={photo} alt="" height={220} />
          </Photo>
        )}
        <DetailHero
          tile={photo ? undefined : <Tile iconName={goal.icon} color={goal.color} size={48} />}
          title={goal.name}
          meta={statusText}
          amount={money(goal.current_amount)}
          balance
          note={
            <Progress>
              <ProgressBar pct={stats.percentage} color={goal.color || undefined} height={8} />
              <Line>
                <span>
                  {Math.round(stats.percentage)}% з {balanceText(formatMoney(goal.target_amount, goal.currency, language, goal.target_amount % 100 !== 0))}
                </span>
                {!stats.isCompleted && <span>лишилось {money(stats.remaining)}</span>}
              </Line>
            </Progress>
          }
        />

        {(canTopUp || takeFrom || (canEdit && (stats.isPaused || canExtend || !accounts.length))) && (
          <Actions>
            {canTopUp && (
              <ActionButton type="button" $primary={!canExtend} onClick={() => setToppingUp(true)}>
                Поповнити
              </ActionButton>
            )}
            {takeFrom && (
              <ActionButton $primary onClick={take}>
                Забрати на покупку
              </ActionButton>
            )}
            {canEdit && !accounts.length && !stats.isPaused && (
              <ActionButton type="button" $primary={!canExtend} onClick={() => setLinking(true)}>
                Привʼязати рахунок
              </ActionButton>
            )}
            {canEdit && stats.isPaused && (
              <ActionButton $primary disabled={update.isPending} onClick={() => update.mutate({ status: "active" })}>
                Відновити
              </ActionButton>
            )}
            {canEdit && canExtend && (
              <ActionButton
                type="button"
                $primary
                onClick={() => setExtending(true)}
              >
                Продовжити термін
              </ActionButton>
            )}
          </Actions>
        )}

        <Group>
          <Row
            title="Дедлайн"
            trailing={
              <Meta>
                {goal.date_deadline
                  ? format(new Date(goal.date_deadline), "d MMMM yyyy", {
                      locale: uk,
                    })
                  : "Без дедлайну"}
              </Meta>
            }
          />
          {!stats.isCompleted && stats.daysLeft !== null && stats.daysLeft >= 0 && (
            <Row
              title="Лишилось"
              trailing={<Meta>{stats.daysLeft === 0 ? "Сьогодні" : daysText(stats.daysLeft)}</Meta>}
            />
          )}
          {!stats.isCompleted && (
            <Row
              title="Прогноз"
              subtitle={
                stats.forecastDate
                  ? `За нинішнього темпу ${format(stats.forecastDate, "d MMMM yyyy", { locale: uk })}`
                  : undefined
              }
              wrapSubtitle
              trailing={<Meta>{FORECAST[stats.forecastStatus]}</Meta>}
            />
          )}
          {!stats.isCompleted && !!goal.date_deadline && (
            <Row
              title="Потрібно на день"
              trailing={<Amount>{money(stats.dailyNeeded)}</Amount>}
            />
          )}
        </Group>

        <Section caption="Рахунки" action={canEdit && accounts.length > 0 && <TextAction type="button" onClick={() => setLinking(true)}>Прив'язати ще</TextAction>}>
          <Group>
            {accounts.map((acc) => (
              <Row
                key={acc.id}
                to={`/accounts/${acc.id}`}
                leading={<AccountTile account={acc} size={30} />}
                title={acc.name}
                trailing={<Meta>{money(acc.balance ?? 0, acc.currency)}</Meta>}
                chevron
              />
            ))}
            {accounts.length > 0 ? (
              <Row
                title="Всього"
                trailing={<Amount>{money(accountsTotal)}</Amount>}
              />
            ) : (
              <Row
                title="Рахунки не прив'язані"
                subtitle="Гроші на цілі рахуються з прив'язаних рахунків"
              />
            )}
          </Group>
        </Section>

        {goal.description && <Note>{goal.description}</Note>}
        {link && (
          <Group>
            <Row
              onClick={() => window.open(link, "_blank", "noopener")}
              leading={
                <HiOutlineArrowTopRightOnSquare
                  size={20}
                  color="var(--m-accent)"
                />
              }
              title="Посилання"
              subtitle={goal.external_link}
            />
          </Group>
        )}

      </Body>

      {linking && <GoalAccountSheet open={linking} onOpenChange={setLinking} goal={goal} />}

      {viewer && photo && (
        <PhotoViewer
          urls={[photo]}
          startIndex={0}
          onClose={() => setViewer(false)}
        />
      )}
      <ConfirmSheet
        open={!!confirm}
        onOpenChange={(open) => !open && setConfirm(null)}
        message={confirm?.message ?? ""}
        actions={confirm?.actions ?? []}
      />
      <Sheet
        open={extending}
        onOpenChange={setExtending}
        title="Продовжити термін"
        footer={
          <PrimaryButton
            type="button"
            disabled={!newDeadline || update.isPending}
            onClick={() =>
              update.mutate({
                date_deadline: new Date(`${newDeadline}T12:00:00`).getTime(),
                status: "active",
              })
            }
          >
            Зберегти
          </PrimaryButton>
        }
      >
        <Group>
          <Row
            title="Новий дедлайн"
            trailing={
              <RowInput
                type="date"
                aria-label="Новий дедлайн"
                min={format(new Date(), "yyyy-MM-dd")}
                value={newDeadline}
                onChange={(e) => setNewDeadline(e.target.value)}
              />
            }
          />
        </Group>
      </Sheet>
      {toppingUp && topUpAccount && (
        <AddSheet
          open
          onOpenChange={(open) => !open && setToppingUp(false)}
          onUpload={() => undefined}
          title="Поповнити ціль"
          prefill={{ ...emptyInitial(), kind: "transfer", targetAccountId: topUpAccount.id }}
        />
      )}
      {taking && takeFrom && (
        <AddSheet
          open
          onOpenChange={(open) => !open && setTaking(false)}
          onUpload={() => undefined}
          title="Забрати на покупку"
          preferCurrency={takeFrom.currency}
          prefill={{ ...emptyInitial(), kind: "transfer", accountId: takeFrom.id, amount: minorToInput(Math.min(takeFrom.balance ?? 0, goal.target_amount)) }}
        />
      )}
      {party && stats.isCompleted && (
        <GoalReached
          name={goal.name}
          amount={balanceText(formatMoney(goal.target_amount, goal.currency, language, goal.target_amount % 100 !== 0))}
          onClose={() => setParty(false)}
          onTake={takeFrom ? take : undefined}
          onNewGoal={() => {
            setParty(false);
            setCreating(true);
          }}
        />
      )}
      {creating && <GoalFormSheet open onOpenChange={(open) => !open && setCreating(false)} />}
      {editing && (
        <GoalFormSheet
          open={editing}
          onOpenChange={(open) => {
            if (!open) {
              setEditing(false);
              refresh();
            }
          }}
          editingGoal={goal}
        />
      )}
    </Page>
  );
}
