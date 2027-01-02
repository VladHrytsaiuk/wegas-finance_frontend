import type { ReactNode } from "react";
import {
  HiOutlineAdjustmentsHorizontal,
  HiOutlineArrowDownOnSquareStack,
  HiOutlineCalendarDays,
  HiOutlineChartPie,
  HiOutlineCog6Tooth,
  HiOutlineFlag,
  HiOutlineLightBulb,
  HiOutlineReceiptPercent,
  HiOutlineScale,
} from "react-icons/hi2";

import { WorkspaceSwitch } from "../../../components/WorkspaceSwitch";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { LargeTitle, Screen } from "../../../mobile/ui/Screen";
import { Tile } from "../../../mobile/ui/Tile";
import { money, shortDay } from "./format";
import { useImports, useInvestGoals, useOverview } from "./useInvest";
import { useAmountsHidden } from "../../../utils/privacy";

// «Ще» простору інвестицій: розділи, яким не вистачило місця в нижньому меню.

const icon = (node: ReactNode) => <Tile icon={node} tint="gray" size={30} />;

export default function InvestMore() {
  useAmountsHidden();
  usePageTitle("Ще");
  const { data: overview } = useOverview();
  const { data: goals = [] } = useInvestGoals();
  const { data: imports = [] } = useImports();
  const waiting = imports.filter((i) => i.status === "pending" || i.status === "mapping").length;
  const overdue = overview?.payouts_due ?? 0;
  const next = overview?.payouts[0];

  const sections: { caption?: string; items: { to: string; label: string; icon: ReactNode; detail?: string }[] }[] = [
    {
      items: [
        {
          to: "/investments/payouts",
          label: "Виплати",
          icon: <HiOutlineCalendarDays size={18} />,
          detail: overdue ? `${overdue} на підтвердження` : next ? shortDay(next.date) : undefined,
        },
        { to: "/investments/analytics", label: "Аналітика", icon: <HiOutlineChartPie size={18} /> },
      ],
    },
    {
      caption: "План",
      items: [
        { to: "/investments/goals", label: "Цілі", icon: <HiOutlineFlag size={18} />, detail: goals.length ? String(goals.length) : undefined },
        {
          to: "/investments/plan",
          label: "Що докупити",
          icon: <HiOutlineScale size={18} />,
          detail: overview?.free && Number(overview.free.free) > 0 ? `вільно ${money(overview.free.free, "UAH")}` : undefined,
        },
        { to: "/investments/advice", label: "Поради", icon: <HiOutlineLightBulb size={18} /> },
      ],
    },
    {
      caption: "Облік",
      items: [
        { to: "/investments/taxes", label: "Податки", icon: <HiOutlineReceiptPercent size={18} /> },
        { to: "/investments/sources", label: "Імпорт", icon: <HiOutlineArrowDownOnSquareStack size={18} />, detail: waiting ? `${waiting} на перегляд` : undefined },
        { to: "/investments/settings", label: "Параметри", icon: <HiOutlineAdjustmentsHorizontal size={18} /> },
      ],
    },
    { items: [{ to: "/settings", label: "Налаштування", icon: <HiOutlineCog6Tooth size={18} /> }] },
  ];

  return (
    <Screen>
      <LargeTitle title="Ще" />
      <div data-tour="space">
        <WorkspaceSwitch />
      </div>
      {sections.map((section, i) => (
        <Section key={i} caption={section.caption}>
          <Group>
            {section.items.map((item) => (
              <Row key={item.to} to={item.to} leading={icon(item.icon)} title={item.label} trailing={item.detail && <Meta>{item.detail}</Meta>} chevron />
            ))}
          </Group>
        </Section>
      ))}
    </Screen>
  );
}
