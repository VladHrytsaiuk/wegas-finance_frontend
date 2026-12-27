import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  HiOutlineChartBar,
  HiOutlineBookmark,
  HiOutlineCalendarDays,
  HiOutlineChartPie,
  HiOutlineFlag,
  HiOutlineUsers,
  HiOutlineCheckCircle,
  HiOutlineGift,
  HiOutlineCube,
  HiOutlineBell,
  HiOutlineBolt,
  HiOutlineCog6Tooth,
  HiOutlineShieldCheck,
  HiOutlineChatBubbleLeftRight,
} from "react-icons/hi2";

import { WorkspaceSwitch } from "../../../components/WorkspaceSwitch";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { useBudgets, useCategories } from "../../../hooks/Budgets/useBudgets";
import { useReminders } from "../../../hooks/Reminders/useReminders";
import { useUserRole } from "../../../hooks/useUserRole";
import { useSettings } from "../../../context/SettingsContext";
import { formatMoney } from "../../../utils/helpers";
import { getGoalsApi } from "../../../services/apiGoals";
import { getShoppingListsApi } from "../../../services/apiShopping";
import { getCounterpartiesApi } from "../../../services/apiCounterparties";
import { Screen, LargeTitle } from "../../../mobile/ui/Screen";
import { Section, Group, Row, Meta } from "../../../mobile/ui/Group";
import { plural } from "../../../mobile/plural";
import { Tile } from "../../../mobile/ui/Tile";
import { budgetTotals } from "../Budgets/budgets";
import { useLeftToPay } from "../Payments/usePlanned";
import { FeedbackSheet } from "../../../mobile/FeedbackSheet";

interface Item {
  to: string;
  label: string;
  icon: ReactNode;
  detail?: string;
}

const icon = (node: ReactNode) => <Tile icon={node} tint="gray" size={30} />;

function MobileMore() {
  usePageTitle("Ще");
  const { user } = useUserRole();
  const { currency, language } = useSettings();
  const [feedback, setFeedback] = useState(false);

  const { data: goals = [] } = useQuery({ queryKey: ["goals"], queryFn: getGoalsApi });
  const { data: lists = [] } = useQuery({ queryKey: ["shopping-lists"], queryFn: getShoppingListsApi });
  const { data: counterparties = [] } = useQuery({
    queryKey: ["counterparties"],
    queryFn: getCounterpartiesApi,
  });

  const remindersNow = useReminders().items.filter((i) => i.active).length;
  const leftToPay = useLeftToPay();
  const { budgets } = useBudgets();
  const totals = budgetTotals(budgets, useCategories());
  const budgetLeft = totals ? totals.amount - totals.spent : 0;

  const activeGoals = goals.filter((g) => g.status === "active").length;
  const itemsLeft = lists.reduce(
    (sum, list) => sum + (list.items || []).filter((i) => !i.is_bought).length,
    0,
  );
  const owedToUs = counterparties.reduce(
    (sum, cp) =>
      sum +
      (cp.balances || [])
        .filter((b) => b.currency === currency && b.balance > 0)
        .reduce((s, b) => s + b.balance, 0),
    0,
  );

  const sections: { caption?: string; items: Item[] }[] = [
    {
      items: [
        { to: "/statistics", label: "Статистика", icon: <HiOutlineChartBar size={18} /> },
        {
          to: "/budgets",
          label: "Бюджети",
          icon: <HiOutlineChartPie size={18} />,
          detail: totals
            ? `${budgetLeft < 0 ? "понад ліміт" : "лишилось"} ${formatMoney(Math.abs(budgetLeft), totals.currency, language, false)}`
            : undefined,
        },
        {
          to: "/payments",
          label: "Платежі",
          icon: <HiOutlineCalendarDays size={18} />,
          detail: leftToPay > 0 ? `ще ${formatMoney(leftToPay, currency, language, false)} цього місяця` : undefined,
        },
        { to: "/templates", label: "Шаблони", icon: <HiOutlineBookmark size={18} /> },
      ],
    },
    {
      caption: "Сімʼя",
      items: [
        {
          to: "/goals",
          label: "Цілі",
          icon: <HiOutlineFlag size={18} />,
          detail: activeGoals > 0 ? `${activeGoals} ${plural(activeGoals, "активна", "активні", "активних")}` : undefined,
        },
        {
          to: "/debts",
          label: "Борги",
          icon: <HiOutlineUsers size={18} />,
          detail: owedToUs > 0 ? `вам винні ${formatMoney(owedToUs, currency, language, false)}` : undefined,
        },
        {
          to: "/shopping",
          label: "Покупки",
          icon: <HiOutlineCheckCircle size={18} />,
          detail: itemsLeft > 0 ? `${itemsLeft} ${plural(itemsLeft, "товар", "товари", "товарів")}` : undefined,
        },
        { to: "/wishlist", label: "Вішліст", icon: <HiOutlineGift size={18} /> },
      ],
    },
    {
      caption: "Дім",
      items: [
        { to: "/assets", label: "Активи", icon: <HiOutlineCube size={18} /> },
        { to: "/utility", label: "Комуналка", icon: <HiOutlineBolt size={18} /> },
        {
          to: "/reminders",
          label: "Нагадування",
          icon: <HiOutlineBell size={18} />,
          detail: remindersNow > 0 ? `${remindersNow} зараз` : undefined,
        },
      ],
    },
    {
      items: [
        { to: "/settings", label: "Налаштування", icon: <HiOutlineCog6Tooth size={18} /> },
        ...((user as { is_platform_admin?: boolean } | undefined)?.is_platform_admin
          ? [{ to: "/admin", label: "Адмін-панель", icon: <HiOutlineShieldCheck size={18} /> }]
          : []),
      ],
    },
  ];

  return (
    <Screen>
      <LargeTitle title="Ще" />
      <div data-tour="space">
        <WorkspaceSwitch />
      </div>
      {sections.map((section, index) => (
        <div key={index} data-tour={`more-${index}`}>
        <Section caption={section.caption}>
          <Group>
            {section.items.map((item) => (
              <Row
                key={item.to}
                to={item.to}
                leading={icon(item.icon)}
                title={item.label}
                trailing={item.detail && <Meta>{item.detail}</Meta>}
                chevron
              />
            ))}
          </Group>
        </Section>
        </div>
      ))}
      <Group>
        <Row
          onClick={() => setFeedback(true)}
          leading={icon(<HiOutlineChatBubbleLeftRight size={18} />)}
          title="Написати в підтримку"
          chevron
        />
      </Group>
      <FeedbackSheet open={feedback} onOpenChange={setFeedback} />
    </Screen>
  );
}

export default MobileMore;
