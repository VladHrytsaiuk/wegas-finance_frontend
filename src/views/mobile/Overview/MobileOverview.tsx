import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { uk, enUS } from "date-fns/locale";

import { DesktopOverview } from "../../../desktop/DesktopOverview";
import { useIsMobile } from "../../../hooks/useIsMobile";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { Screen, LargeTitle } from "../../../mobile/ui/Screen";
import { Section } from "../../../mobile/ui/Group";
import { Empty } from "../../../mobile/ui/Empty";
import { AccountSheet } from "../Accounts/AccountSheet";
import { AttentionList, BudgetList, MemberAvatars, MonthCard, PlansList, RecentList, StartSteps, TotalBalance } from "./blocks";
import { useMobileOverview } from "./useMobileOverview";

// Огляд: одна головна сума, місяць на спільній шкалі, далі лише те, що треба
// зробити, і останні операції.

function MobileOverview() {
  usePageTitle("Огляд");
  const isMobile = useIsMobile();
  const data = useMobileOverview(isMobile ? 5 : 8);
  const navigate = useNavigate();
  const [addingAccount, setAddingAccount] = useState(false);
  const today = format(new Date(), "EEEE, d MMMM", { locale: data.language === "uk" ? uk : enUS });

  return (
    <Screen>
      {isMobile ? (
        <>
          <LargeTitle title="Огляд" subtitle={today} trailing={<MemberAvatars data={data} />} />
          <TotalBalance data={data} />
          {data.isNew && <StartSteps data={data} onAddAccount={() => setAddingAccount(true)} />}
          {data.monthReady && !data.isNew && <MonthCard data={data} />}
          <BudgetList data={data} />
          <AttentionList data={data} />
          <PlansList data={data} />
          {data.noOperations && !data.isNew && (
            <Section title="Останні операції">
              <Empty>{data.isMine ? "На ваших рахунках операцій ще немає." : "Операцій ще немає. Додайте першу кнопкою «+» унизу: витрату, дохід, переказ або борг."}</Empty>
            </Section>
          )}
          <RecentList data={data} />
        </>
      ) : (
        <DesktopOverview data={data} today={today} onAddAccount={() => setAddingAccount(true)} />
      )}

      {addingAccount && (
        <AccountSheet
          open
          onOpenChange={(open) => !open && setAddingAccount(false)}
          onCreated={(created) => navigate(`/accounts/${created.id}`)}
        />
      )}
    </Screen>
  );
}

export default MobileOverview;
