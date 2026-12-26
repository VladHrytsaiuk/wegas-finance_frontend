import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { HiOutlineFlag, HiOutlineShieldCheck } from "react-icons/hi2";
import toast from "react-hot-toast";

import { deleteInvestGoalApi, type InvestScenario } from "../../../services/apiInvest";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { Footnote } from "../../../mobile/ui/Field";
import { Amount, Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { MoreMenu } from "../../../mobile/ui/MoreMenu";
import { deleteIcon, editIcon } from "../../../mobile/ui/menuIcons";
import { NavBar } from "../../../mobile/ui/NavBar";
import { Body, DetailHero, Page, ProgressBar } from "../../../mobile/ui/Page";
import { Tile } from "../../../mobile/ui/Tile";
import { DataState } from "./DataState";
import { dayText, inMonth, isZero, money, monthText, percent } from "./format";
import { Lazy } from "./layout";
import { InvestGoalSheet } from "./InvestGoalSheet";
import { Lead } from "./parts";
import { showError, useInvestGoals, useInvestSettings, usePortfolio, useRefreshInvest } from "./useInvest";
import { useAmountsHidden } from "../../../utils/privacy";

// Ціль: скільки є, скільки відкладати щомісяця і що буде за різного ринку.

const SCENARIO: Record<InvestScenario["key"], string> = { bad: "Якщо ринок підведе", normal: "Якщо все як зазвичай", good: "Якщо пощастить" };

export default function InvestGoal() {
  useAmountsHidden();
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const refresh = useRefreshInvest();
  const query = useInvestGoals();
  const { data } = query;
  const { data: portfolio } = usePortfolio();
  const { data: settings } = useInvestSettings();
  const [editing, setEditing] = useState(false);
  const goal = data?.find((g) => g.id === id);
  usePageTitle(goal?.name ?? "Ціль");
  const remove = useMutation({
    mutationFn: () => deleteInvestGoalApi(id),
    onSuccess: async () => {
      navigate("/investments/goals", { replace: true });
      await refresh();
      toast.success("Ціль видалено");
    },
    onError: showError("Не вдалося видалити ціль"),
  });
  const back = () => (window.history.length > 1 ? navigate(-1) : navigate("/investments/goals"));
  if (!goal) {
    return (
      <Page>
        <NavBar backLabel="Цілі" onBack={back} />
        <DataState query={query} missing="Такої цілі немає." />
      </Page>
    );
  }

  const show = (value: string | number) => money(value, goal.currency);
  const left = Number(goal.target_now) - Number(goal.current);
  const done = left <= 0;
  const cushion = goal.kind === "cushion";
  const scenarios = goal.scenarios ?? [];
  const usual = scenarios.find((s) => s.key === "normal") ?? scenarios[0];
  const hasDate = goal.months_to > 0;
  const monthly = Number(goal.monthly);
  const need = usual ? Number(usual.monthly) : 0;
  const names = goal.account_ids?.map((a) => portfolio?.accounts.find((x) => x.id === a)?.name).filter(Boolean) ?? [];

  const verdict = done
    ? "Уся сума вже є."
    : hasDate && usual
      ? need <= monthly
        ? `Внеску ${show(monthly)} на місяць має вистачити, щоб устигнути до ${dayText(goal.target_date)}.`
        : `Щоб устигнути до ${dayText(goal.target_date)}, відкладайте приблизно ${show(need)} на місяць${monthly ? `, зараз — ${show(monthly)}` : ""}.`
      : usual?.date
        ? `Якщо відкладати по ${show(monthly)}, збереться приблизно ${inMonth(usual.date)}.`
        : "Вкажіть, скільки відкладаєте щомісяця, і ми порахуємо, коли збереться.";

  return (
    <Page>
      <NavBar
        backLabel="Цілі"
        onBack={back}
        trailing={
          <MoreMenu
            label="Дії з ціллю"
            disabled={remove.isPending}
            actions={[
              { label: "Змінити", icon: editIcon, onSelect: () => setEditing(true) },
              { label: "Видалити", icon: deleteIcon, destructive: true, confirm: `Видалити ціль «${goal.name}»? Активи й операції залишаться.`, onSelect: () => remove.mutate() },
            ]}
          />
        }
      />
      <Body>
        <DetailHero
          tile={<Tile icon={cushion ? <HiOutlineShieldCheck size={24} /> : <HiOutlineFlag size={24} />} tint="gray" size={44} />}
          title={goal.name}
          meta={goal.target_date ? `до ${dayText(goal.target_date)}` : cushion ? "Запас на чорний день" : "Без дати"}
          amount={show(goal.current)}
          note={`${percent(goal.progress, 0)} з ${show(goal.target_now)}${done ? "" : `, лишилось ${show(left)}`}`}
        />
        <ProgressBar pct={Number(goal.progress)} height={8} />
        <Lead>{verdict}</Lead>

        {!done && !cushion && scenarios.length > 1 && (
          <Section title="Три варіанти">
            <Group>
              {scenarios.map((s) => (
                <Row
                  key={s.key}
                  title={SCENARIO[s.key]}
                  subtitle={`${Number(s.rate) < 0 ? "−" : ""}${percent(Math.abs(Number(s.rate)))} понад інфляцію${hasDate && monthly ? `, до дати буде ${show(s.reach)}` : ""}`}
                  wrapSubtitle
                  trailing={
                    hasDate ? (
                      <>
                        <Amount>{isZero(s.monthly) ? "вистачить" : show(s.monthly)}</Amount>
                        {!isZero(s.monthly) && <Meta>на місяць</Meta>}
                      </>
                    ) : (
                      <Meta>{s.date ? monthText(s.date.slice(0, 7)) : "не збереться"}</Meta>
                    )
                  }
                />
              ))}
            </Group>
            <Footnote>Суми в нинішніх цінах. Майбутню дохідність не знає ніхто: це діапазон для вашого профілю ризику, а не обіцянка.</Footnote>
          </Section>
        )}
        <Section title="Як рахуємо">
          <Group>
            <Row
              title="Уже зібрано"
              subtitle={
                goal.source === "accounts"
                  ? names.join(", ") || "Рахунки не вибрано"
                  : goal.source === "share"
                    ? `${percent(goal.share, 0)} портфеля`
                    : goal.source === "cash"
                      ? "Гроші на рахунках у бюджеті"
                      : "Суму вказали ви"
              }
              wrapSubtitle
              trailing={<Meta>{show(goal.current)}</Meta>}
            />
            <Row title="Відкладаєте щомісяця" trailing={<Meta>{monthly ? show(monthly) : "не вказано"}</Meta>} />
            {cushion && isZero(goal.target) && <Row title="Потрібна сума" subtitle={`Ваші середні витрати за ${settings?.cushion_months ?? 6} міс.`} wrapSubtitle trailing={<Meta>{show(goal.target_now)}</Meta>} />}
          </Group>
        </Section>
      </Body>
      <Lazy>{editing && <InvestGoalSheet goal={goal} onClose={() => setEditing(false)} />}</Lazy>
    </Page>
  );
}
