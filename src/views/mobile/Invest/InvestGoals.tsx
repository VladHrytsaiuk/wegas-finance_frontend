import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { HiOutlineFlag, HiOutlinePlus, HiOutlineShieldCheck } from "react-icons/hi2";
import styled from "styled-components";

import { useIsMobile } from "../../../hooks/useIsMobile";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { Empty } from "../../../mobile/ui/Empty";
import { Amount, Group, Row } from "../../../mobile/ui/Group";
import { NavBar, NavButton } from "../../../mobile/ui/NavBar";
import { Body, Page, ProgressBar } from "../../../mobile/ui/Page";
import { LargeTitle } from "../../../mobile/ui/Screen";
import { Tile } from "../../../mobile/ui/Tile";
import { DataState } from "./DataState";
import { inMonth, money, percent } from "./format";
import { Lazy } from "./layout";
import { InvestGoalSheet } from "./InvestGoalSheet";
import { useInvestGoals } from "./useInvest";
import { useAmountsHidden } from "../../../utils/privacy";

// Цілі інвестицій: скільки зібрано і коли збереться з нинішнім внеском.

const Sub = styled.span`
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding-top: 5px;
  white-space: normal;
`;

export default function InvestGoals() {
  useAmountsHidden();
  usePageTitle("Цілі інвестицій");
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const query = useInvestGoals();
  const { data } = query;
  const [adding, setAdding] = useState(false);
  const goals = data ?? [];
  const add = (
    <NavButton type="button" aria-label="Нова ціль" onClick={() => setAdding(true)}>
      <HiOutlinePlus size={24} aria-hidden="true" />
    </NavButton>
  );

  return (
    <Page>
      <NavBar backLabel="Ще" onBack={() => navigate("/investments/more")} trailing={isMobile ? add : undefined} />
      <Body>
        <LargeTitle title="Цілі" trailing={isMobile ? undefined : add} />
        {!data && <DataState query={query} />}
        {data && goals.length === 0 && (
          <Empty pose="vidkladaiemo" title="Навіщо відкладаєте?" action={{ label: "Додати ціль", onClick: () => setAdding(true) }}>
            Із ціллю видно, чи вистачає щомісячного внеску і коли збереться потрібна сума.
          </Empty>
        )}
        <Group>
          {goals.map((g) => {
            const pct = Number(g.progress);
            const plan = g.scenarios?.find((s) => s.key === "normal") ?? g.scenarios?.[0];
            return (
              <Row
                key={g.id}
                to={`/investments/goals/${g.id}`}
                leading={<Tile icon={g.kind === "cushion" ? <HiOutlineShieldCheck size={22} /> : <HiOutlineFlag size={22} />} tint="gray" size={40} />}
                title={g.name}
                subtitle={
                  <Sub>
                    <ProgressBar pct={pct} />
                    <span>{[`${money(g.current, g.currency)} з ${money(g.target_now, g.currency)}`, pct < 100 && plan?.date && `збереться ${inMonth(plan.date)}`].filter(Boolean).join(", ")}</span>
                  </Sub>
                }
                trailing={<Amount>{percent(pct, 0)}</Amount>}
              />
            );
          })}
        </Group>
      </Body>
      <Lazy>{adding && <InvestGoalSheet onClose={() => setAdding(false)} onSaved={(id) => navigate(`/investments/goals/${id}`)} />}</Lazy>
    </Page>
  );
}
