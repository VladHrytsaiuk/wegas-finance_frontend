import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import {
  HiOutlineArrowTrendingDown,
  HiOutlineBanknotes,
  HiOutlineBuildingLibrary,
  HiOutlineCalendarDays,
  HiOutlineChartPie,
  HiOutlineClock,
  HiOutlineCurrencyDollar,
  HiOutlineFlag,
  HiOutlineLifebuoy,
  HiOutlineReceiptPercent,
  HiOutlineScale,
} from "react-icons/hi2";

import type { InvestAdvice as Advice, InvestFact } from "../../../services/apiInvest";
import { useIsMobile } from "../../../hooks/useIsMobile";
import { Empty } from "../../../mobile/ui/Empty";
import { Footnote } from "../../../mobile/ui/Field";
import { Amount, Group, Row, Section } from "../../../mobile/ui/Group";
import { Tile } from "../../../mobile/ui/Tile";
import { useAmountsHidden } from "../../../utils/privacy";
import { WhySheet } from "../Overview/WhySheet";
import { DataState } from "./DataState";
import { dayText, money, percent } from "./format";
import { FreeMoneySheet } from "./FreeMoneySheet";
import { InvestScreen } from "./layout";
import { ClassTile, CurrencySwitch } from "./parts";
import { target } from "./target";
import { useInvestAdvice, useOverview, useSaveInvestSettings } from "./useInvest";

// «Поради» простору інвестицій: де портфель перекошений і яких видів активів бракує
// до власного плану. Рахує сервер, у кожної поради є розрахунок і ризик.

const ICON: Record<string, ReactNode> = {
  cushion: <HiOutlineLifebuoy size={20} />,
  horizon: <HiOutlineClock size={20} />,
  noplan: <HiOutlineScale size={20} />,
  drift: <HiOutlineScale size={20} />,
  single: <HiOutlineChartPie size={20} />,
  place: <HiOutlineBuildingLibrary size={20} />,
  currency: <HiOutlineCurrencyDollar size={20} />,
  maturity: <HiOutlineCalendarDays size={20} />,
  idle: <HiOutlineBanknotes size={20} />,
  goal: <HiOutlineFlag size={20} />,
  fees: <HiOutlineReceiptPercent size={20} />,
  real: <HiOutlineArrowTrendingDown size={20} />,
};

const ACTION: Record<string, string> = {
  free: "Порахувати вільні гроші",
  plan: "Відкрити план",
  goal: "Відкрити ціль",
  instrument: "Відкрити актив",
  payouts: "Відкрити виплати",
  operations: "Відкрити операції",
  analytics: "Відкрити аналітику",
};

const shown = (f: InvestFact) => (f.kind === "money" ? money(f.value, f.currency) : f.kind === "percent" ? percent(f.value) : dayText(f.value));

export default function InvestAdvice() {
  useAmountsHidden();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { data, ...query } = useInvestAdvice();
  const { data: overview } = useOverview();
  const save = useSaveInvestSettings();
  const [opened, setOpened] = useState<Advice | null>(null);
  const [counting, setCounting] = useState(false);

  if (!data) {
    return (
      <InvestScreen title="Поради">
        <DataState query={query} />
      </InvestScreen>
    );
  }

  const portfolio = data.items.filter((a) => a.group !== "idea");
  const ideas = data.items.filter((a) => a.group === "idea");
  const showAgain = () => save.mutate({ show_hints: data.hidden });

  const act = (action: string) => {
    setOpened(null);
    if (action === "free") setCounting(true);
    else navigate(target(action));
  };
  const rows = (items: Advice[]) => (
    <Group>
      {items.map((a) => (
        <Row
          key={a.key}
          leading={a.class ? <ClassTile type={a.class} /> : <Tile icon={ICON[a.kind]} tint="gray" />}
          title={a.title}
          subtitle={a.short}
          wrapSubtitle
          trailing={a.value && <Amount>{shown(a.value)}</Amount>}
          onClick={() => setOpened(a)}
          chevron
        />
      ))}
    </Group>
  );
  const foot = data.items.length > 0 && (
    <div key="foot">
      {data.hidden.length > 0 && (
        <Group>
          <Row onClick={showAgain} title="Показати сховані" trailing={<Amount $tone="muted">{data.hidden.length}</Amount>} />
        </Group>
      )}
      <Footnote>Це розрахунок за вашими даними, а не фінансова консультація. Вартість активів може і впасти.</Footnote>
    </div>
  );
  const ideaBlock = ideas.length > 0 && (
    <Section key="ideas" title="Чого бракує до плану">
      {rows(ideas)}
      <Footnote>Це види активів із вашого плану. Конкретний папір обираєте самі.</Footnote>
    </Section>
  );

  return (
    <InvestScreen title="Поради" trailing={data.items.length > 0 && <CurrencySwitch />} side={portfolio.length > 0 ? [ideaBlock] : []} below={isMobile ? [foot] : []}>
      {data.items.length === 0 &&
        (data.hidden.length > 0 ? (
          <Empty pose="spokiy" title="Усі поради сховано" action={{ label: "Показати знову", onClick: showAgain }}>
            Наступного місяця перевіримо ще раз.
          </Empty>
        ) : data.empty ? (
          <Empty pose="statystyka" title="Порад поки немає" action={{ label: "Додати перший актив", onClick: () => navigate("/investments/dashboard") }}>
            Запишіть, що вже маєте, і ми перевіримо, чи немає перекосів.
          </Empty>
        ) : (
          <Empty pose="spokiy" title="Усе за планом">Перекосів не знайшли. Якщо щось зміниться, порада з'явиться тут.</Empty>
        ))}
      {portfolio.length > 0 ? <Section title="Ваш портфель">{rows(portfolio)}</Section> : ideaBlock}
      {!isMobile && foot}
      {opened && (
        <WhySheet
          open
          onOpenChange={(open) => !open && setOpened(null)}
          name={opened.group === "idea" ? "Ідея" : "Порада"}
          title={opened.title}
          why={{
            text: opened.text,
            notes: [
              { title: "Коли підходить", text: opened.fits },
              { title: "Ризики", text: opened.risk },
            ],
            facts: opened.facts.map((f) => [f.label, shown(f)]),
            lines: opened.lines.length > 0 ? { title: opened.lines_title, items: opened.lines.map((l) => ({ title: l.label, subtitle: l.note || undefined, value: shown(l) })) } : undefined,
          }}
          action={{ label: ACTION[opened.action.split(":")[0]] ?? ACTION.analytics, onClick: () => act(opened.action) }}
          onHide={() => {
            save.mutate({ dismiss_hint: opened.key });
            setOpened(null);
          }}
        />
      )}
      {counting && overview?.free && <FreeMoneySheet free={overview.free} onClose={() => setCounting(false)} />}
    </InvestScreen>
  );
}
