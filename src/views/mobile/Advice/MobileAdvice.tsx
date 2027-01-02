import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { HiOutlineArrowsRightLeft, HiOutlineBanknotes, HiOutlineChartPie, HiOutlineReceiptPercent, HiOutlineShoppingBag, HiOutlineArrowPath } from "react-icons/hi2";

import { useSettings } from "../../../context/SettingsContext";
import { Block, Column, Columns } from "../../../desktop/Board";
import { useBudgets } from "../../../hooks/Budgets/useBudgets";
import { useIsMobile } from "../../../hooks/useIsMobile";
import { useMoneyScope } from "../../../hooks/useMoneyScope";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { Empty } from "../../../mobile/ui/Empty";
import { Footnote } from "../../../mobile/ui/Field";
import { Amount, Group, Row, Section } from "../../../mobile/ui/Group";
import { ScreenState } from "../../../mobile/ui/Loader";
import { NavBar } from "../../../mobile/ui/NavBar";
import { Body, Page } from "../../../mobile/ui/Page";
import { LargeTitle } from "../../../mobile/ui/Screen";
import { ScopeSwitch } from "../../../mobile/ui/ScopeSwitch";
import { Tile } from "../../../mobile/ui/Tile";
import { getAdviceApi, getHasykTipsApi, type Advice } from "../../../services/apiHasyk";
import { formatMoney } from "../../../utils/helpers";
import { balanceText, useAmountsHidden } from "../../../utils/privacy";
import { BudgetSheet } from "../Budgets/BudgetSheet";
import { roundedLimit } from "../Budgets/budgets";
import { hideTip, showTips, useHiddenTips } from "../Overview/hiddenTips";
import { serverTip } from "../Overview/serverTips";
import type { HasykWhy } from "../Overview/hasykTip";
import { WhySheet } from "../Overview/WhySheet";
import { CategoryTile } from "../Recap/sections";
import { adviceText } from "./advice";

// «Поради»: що важливо зараз (ті самі поради Гасика, що на Огляді) і про які витрати
// можна вирішити інакше, з цифрами за кілька місяців.

const ICON = {
  over: <HiOutlineChartPie size={20} />,
  cheaper: <HiOutlineArrowsRightLeft size={20} />,
  small: <HiOutlineShoppingBag size={20} />,
  subscriptions: <HiOutlineArrowPath size={20} />,
  fees: <HiOutlineReceiptPercent size={20} />,
  loan: <HiOutlineBanknotes size={20} />,
};

interface Opened {
  key: string;
  headline: string;
  why: HasykWhy;
  action?: { label: string; onClick: () => void };
}

export default function MobileAdvice() {
  usePageTitle("Поради");
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { currency, language } = useSettings();
  const { owner, person } = useMoneyScope();
  const { budgets, isMine } = useBudgets();
  const hidden = useHiddenTips();
  useAmountsHidden(); // «око» ховає залишки й тут
  const [opened, setOpened] = useState<Opened | null>(null);
  const [limit, setLimit] = useState<Advice | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["stats", "hasyk", "advice", owner ?? "", currency],
    queryFn: () => getAdviceApi(owner),
  });
  const { data: tips, isLoading: tipsLoading } = useQuery({
    queryKey: ["stats", "hasyk", "tips", owner ?? "", currency],
    queryFn: () => getHasykTipsApi(owner),
  });

  const money = (minor: number, cur: string, cents = false) => formatMoney(minor, cur, language, cents);
  const allNow = (tips ?? []).map((t) => serverTip(t, money, (minor, cur) => balanceText(money(minor, cur))));
  const now = allNow.filter((t) => !hidden.includes(t.key));
  const habits = (data ?? []).filter((a) => !hidden.includes(a.key));
  const away = [...allNow, ...(data ?? [])].filter((t) => hidden.includes(t.key)).map((t) => t.key);

  const title = <LargeTitle title="Поради" trailing={<ScopeSwitch />} />;
  const state = isLoading || tipsLoading ? (
    <ScreenState loading />
  ) : isError ? (
    <Empty pose="pomylka" title="Не вдалося скласти поради" action={{ label: "Повторити", onClick: () => void refetch() }}>
      Перевірте звʼязок і спробуйте ще раз.
    </Empty>
  ) : !data ? (
    <Empty pose="statystyka" title="Поради скоро будуть">Сервер ще на старій версії. Після оновлення вони зʼявляться тут самі.</Empty>
  ) : now.length + habits.length === 0 ? (
    away.length > 0 ? (
      <Empty pose="spokiy" title="Усі поради сховано" action={{ label: "Показати знову", onClick: () => showTips(away) }}>
        Нові зʼявляться, коли щось зміниться.
      </Empty>
    ) : (
      <Empty pose="spokiy" title="Порад поки немає">Вони зʼявляються, коли є що порівняти: кілька місяців операцій і чеки з товарами.</Empty>
    )
  ) : null;

  const openHabit = (a: Advice) => {
    const text = adviceText(a, money, !person);
    const { action } = text;
    setOpened({
      key: a.key,
      headline: text.headline,
      why: text.why,
      action: action && {
        label: action.label,
        onClick: () => {
          setOpened(null);
          if (action.limit) setLimit(a);
          else navigate(action.to!);
        },
      },
    });
  };

  const urgent = !state && now.length > 0 && (
    <Section title="Зараз">
      <Group>
        {now.map((t) => (
          <Row
            key={t.key}
            title={t.title}
            subtitle={t.text}
            wrapSubtitle
            onClick={() => setOpened({ key: t.key, headline: t.title, why: t.why!, action: { label: t.action, onClick: () => navigate(t.to) } })}
            chevron
          />
        ))}
      </Group>
    </Section>
  );
  const months = !state && habits.length > 0 && (
    <Section title="За останні місяці">
      <Group>
        {habits.map((a) => {
          const text = adviceText(a, money, !person);
          return (
            <Row
              key={a.key}
              leading={a.kind === "grown" ? <CategoryTile id={a.ref_id} /> : <Tile icon={ICON[a.kind]} tint="gray" />}
              title={text.title}
              subtitle={text.subtitle}
              wrapSubtitle
              trailing={<Amount>{text.value}</Amount>}
              onClick={() => openHabit(a)}
              chevron
            />
          );
        })}
      </Group>
    </Section>
  );
  const foot = !state && (
    <>
      {away.length > 0 && (
        <Group>
          <Row onClick={() => showTips(away)} title="Показати сховані" trailing={<Amount $tone="muted">{away.length}</Amount>} />
        </Group>
      )}
      <Footnote>Пораховано з ваших операцій і чеків. Сховану пораду про звички згадаємо наступного місяця, якщо нічого не зміниться.</Footnote>
    </>
  );

  return (
    <Page>
      {isMobile ? (
        <>
          <NavBar backLabel="Ще" onBack={() => navigate("/more")} />
          <Body>
            {title}
            {state}
            {urgent}
            {months}
            {foot}
          </Body>
        </>
      ) : (
        <Columns>
          <Column style={state || !urgent || !months ? { gridColumn: "1 / -1" } : undefined}>
            <Block $fill={!!state}>
              {title}
              {state}
              {months || urgent}
              {foot}
            </Block>
          </Column>
          {months && urgent && (
            <Column>
              <Block>{urgent}</Block>
            </Column>
          )}
        </Columns>
      )}
      {opened && (
        <WhySheet
          open
          onOpenChange={(open) => !open && setOpened(null)}
          name="Порада"
          title={opened.headline}
          why={opened.why}
          action={opened.action}
          onHide={() => {
            hideTip(opened.key);
            setOpened(null);
          }}
        />
      )}
      {limit && <BudgetSheet start={{ categoryId: limit.ref_id, amount: roundedLimit(limit.usual) }} budgets={budgets} personal={isMine} onClose={() => setLimit(null)} />}
    </Page>
  );
}
