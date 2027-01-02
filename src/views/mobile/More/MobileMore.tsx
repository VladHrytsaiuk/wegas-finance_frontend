import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  HiOutlineAdjustmentsHorizontal,
  HiOutlineChartBar,
  HiOutlineBookmark,
  HiOutlineCalendarDays,
  HiOutlineChartPie,
  HiOutlineFlag,
  HiOutlineBanknotes,
  HiOutlineUsers,
  HiOutlineCheckCircle,
  HiOutlineGift,
  HiOutlineLightBulb,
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
import { arrangeMenu } from "../../../mobile/menuLayout";
import { MenuSectionsSheet } from "../../../mobile/MenuSections";
import { NavButton } from "../../../mobile/ui/NavBar";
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
  const { currency, language, menu } = useSettings();
  const [feedback, setFeedback] = useState(false);
  const [arranging, setArranging] = useState(false);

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
  const budgetLeft = totals ? totals.limit - totals.spent : 0;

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
        { to: "/advice", label: "Поради", icon: <HiOutlineLightBulb size={18} /> },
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
        { to: "/loans", label: "Кредити", icon: <HiOutlineBanknotes size={18} /> },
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

  const { pinned, groups } = arrangeMenu(sections, menu);
  const row = (item: Item) => (
    <Row
      key={item.to}
      to={item.to}
      leading={icon(item.icon)}
      title={item.label}
      trailing={item.detail && <Meta>{item.detail}</Meta>}
      chevron
    />
  );

  return (
    <Screen>
      <LargeTitle
        title="Ще"
        trailing={
          menu && (
            <NavButton type="button" aria-label="Розділи меню" onClick={() => setArranging(true)}>
              <HiOutlineAdjustmentsHorizontal size={24} />
            </NavButton>
          )
        }
      />
      <div data-tour="space">
        <WorkspaceSwitch />
      </div>
      {pinned.length > 0 && <Group aria-label="Закріплені розділи" role="group">{pinned.map(row)}</Group>}
      {groups.map((section, index) => section.items.length > 0 && (
        <div key={index} data-tour={`more-${index}`}>
        <Section caption={section.caption}>
          <Group>
            {section.items.map(row)}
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
      {arranging && <MenuSectionsSheet onClose={() => setArranging(false)} />}
      <FeedbackSheet open={feedback} onOpenChange={setFeedback} />
    </Screen>
  );
}

export default MobileMore;
