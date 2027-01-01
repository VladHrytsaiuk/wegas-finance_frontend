import { useState } from "react";
import { useNavigate } from "react-router-dom";
import styled from "styled-components";
import { format } from "date-fns";
import { uk, enUS } from "date-fns/locale";

import { DesktopOverview } from "../../../desktop/lazyScreens";
import { useIsMobile } from "../../../hooks/useIsMobile";
import { useUserRole } from "../../../hooks/useUserRole";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { Logo } from "../../../mobile/ui/Logo";
import { Screen } from "../../../mobile/ui/Screen";
import { Section } from "../../../mobile/ui/Group";
import { Empty } from "../../../mobile/ui/Empty";
import { AnswerMoneySheet } from "../Child/AnswerMoneySheet";
import { ChildMoney } from "../Child/ChildMoney";
import { useMoneyRequests } from "../../../hooks/useChildMoney";
import { useUrlState } from "../../../mobile/useUrlState";
import { AccountSheet } from "../Accounts/AccountSheet";
import { AttentionList, BudgetList, Card, MemberAvatars, MonthCard, PlansList, RecentList, StartSteps, TotalBalance } from "./blocks";
import { Skeleton } from "../../../mobile/ui/Skeleton";
import { isUrgentTip } from "./serverTips";
import { HasykSlider } from "./HasykSlider";
import { useHasykTip, type HasykTip } from "./hasykTip";
import { useHasykTasks } from "./useHasykTasks";
import { FirstSteps, useFirstSteps } from "../Onboarding/FirstSteps";
import { useMobileOverview } from "./useMobileOverview";

// Огляд: одна головна сума з витратами й доходами за 30 днів, порада Гасика, далі лише те, що треба
// зробити, і останні операції. На телефоні кожен блок — окрема картка.

const Board = styled(Screen)`
  @media (max-width: 767px) {
    gap: 12px;
    padding-left: 12px;
    padding-right: 12px;
    padding-bottom: 24px;
  }
`;

const Head = styled.header`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 44px;
  padding: 0 4px;

  /* Розділ і так підсвічено в меню, а читалкам екрана назва потрібна. */
  h1 {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
`;

function MobileOverview() {
  usePageTitle("Огляд");
  const isMobile = useIsMobile();
  const data = useMobileOverview(isMobile ? 5 : 8);
  const { tip: advice, hide: hideAdvice } = useHasykTip(data);
  const { tasks, taken, ready } = useHasykTasks(data.inboxCount, data.language);
  const steps = useFirstSteps(data);
  const { isStartupper, isLoading: roleLoading } = useUserRole();
  const isChild = isStartupper && !roleLoading;
  // Прохання дитини, на яке відповідаємо: сюди ведуть сповіщення й картка Гасика.
  const [askId, setAskId] = useUrlState<string>("ask", "");
  const asked = useMoneyRequests(!roleLoading && !isStartupper);
  const request = askId ? asked.data?.find((r) => r.id === askId) : undefined;
  // Гасик радить по одному: поки йдуть перші кроки, звичайна порада чекає.
  const done: HasykTip = {
    key: "first-steps-done",
    pose: "uspikh",
    title: "Основне є",
    text: isStartupper ? "Тепер заведімо ціль." : "Тепер навчу застосунок працювати за вас.",
    action: isStartupper ? "До цілей" : "Підключення",
    to: isStartupper ? "/goals" : "/settings/integrations",
  };
  const tip = steps.finished ? done : steps.active ? undefined : advice;
  const hide = steps.finished ? steps.hide : hideAdvice;
  const firstSteps = steps.active && !steps.finished;
  const compared = !!tip?.key.startsWith("compare-");
  const navigate = useNavigate();
  const [addingAccount, setAddingAccount] = useState(false);
  const today = format(new Date(), "EEEE, d MMMM", { locale: data.language === "uk" ? uk : enUS });

  return (
    <Board>
      {isMobile ? (
        <>
          <Head>
            <h1>Огляд</h1>
            <Logo height={24} />
            <MemberAvatars data={data} />
          </Head>
          <Card>
            <TotalBalance data={data} />
            {data.flowReady && !data.isNew && <MonthCard data={data} compared={compared} />}
          </Card>
          {isChild && !data.isLoading && (
            <Card>
              <ChildMoney />
            </Card>
          )}
          {data.isLoading ? (
            <Card><Skeleton /></Card>
          ) : (
            <>
              {firstSteps && (
                <Card>
                  <FirstSteps data={data} steps={steps} onAddAccount={() => setAddingAccount(true)} />
                </Card>
              )}
              {data.isNew && !firstSteps && (
                <Card>
                  <StartSteps data={data} onAddAccount={() => setAddingAccount(true)} />
                </Card>
              )}
              {ready && (
                <HasykSlider tasks={tasks} tip={tip} tipFirst={!!tip && isUrgentTip(tip)} onHideTip={hide} />
              )}
              <Card><AttentionList data={data} taken={taken} /></Card>
              <Card><BudgetList data={data} /></Card>
              <Card><PlansList data={data} /></Card>
              {data.noOperations && !data.isNew && (
                <Card>
                  <Section title="Останні операції">
                    <Empty>{data.isMine ? "На ваших рахунках операцій ще немає." : data.person ? `На рахунках (${data.person.name}) операцій ще немає.` : "Операцій ще немає. Додайте першу кнопкою «+» унизу: витрату, дохід, переказ або борг."}</Empty>
                  </Section>
                </Card>
              )}
              <Card><RecentList data={data} /></Card>
            </>
          )}
        </>
      ) : (
        <DesktopOverview isChild={isChild} data={data} tip={ready ? tip : undefined} tasks={tasks} taken={taken} onHideTip={hide} steps={firstSteps ? steps : undefined} today={today} onAddAccount={() => setAddingAccount(true)} />
      )}

      {request && <AnswerMoneySheet key={request.id} request={request} onClose={() => setAskId("")} />}
      {addingAccount && (
        <AccountSheet
          open
          onOpenChange={(open) => !open && setAddingAccount(false)}
          onCreated={(created) => navigate(`/accounts/${created.id}`)}
        />
      )}
    </Board>
  );
}

export default MobileOverview;
