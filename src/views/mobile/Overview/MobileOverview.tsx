import { useState } from "react";
import { useNavigate } from "react-router-dom";
import styled from "styled-components";
import { format } from "date-fns";
import { uk, enUS } from "date-fns/locale";

import { DesktopOverview } from "../../../desktop/lazyScreens";
import { useIsMobile } from "../../../hooks/useIsMobile";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { Logo } from "../../../mobile/ui/Logo";
import { Screen } from "../../../mobile/ui/Screen";
import { Section } from "../../../mobile/ui/Group";
import { Empty } from "../../../mobile/ui/Empty";
import { AccountSheet } from "../Accounts/AccountSheet";
import { AttentionList, BudgetList, Card, MemberAvatars, MonthCard, PlansList, RecentList, StartSteps, TotalBalance } from "./blocks";
import { Skeleton } from "../../../mobile/ui/Skeleton";
import { HasykCard } from "./HasykCard";
import { useHasykTip } from "./hasykTip";
import { useMobileOverview } from "./useMobileOverview";

// Огляд: одна головна сума з місяцем, порада Гасика, далі лише те, що треба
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
  const { tip, hide } = useHasykTip(data);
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
            {data.monthReady && !data.isNew && <MonthCard data={data} compared={compared} />}
          </Card>
          {data.isLoading ? (
            <Card><Skeleton /></Card>
          ) : (
            <>
              {data.isNew && (
                <Card>
                  <StartSteps data={data} onAddAccount={() => setAddingAccount(true)} />
                </Card>
              )}
              {tip && <HasykCard key={tip.key} tip={tip} onHide={hide} />}
              <Card><AttentionList data={data} /></Card>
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
        <DesktopOverview data={data} tip={tip} onHideTip={hide} today={today} onAddAccount={() => setAddingAccount(true)} />
      )}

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
