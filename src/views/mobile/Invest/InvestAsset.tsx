import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { HiOutlineCurrencyDollar } from "react-icons/hi2";

import type { InvestInstrumentCard, InvestPayout } from "../../../services/apiInvest";
import { useIsMobile } from "../../../hooks/useIsMobile";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { Footnote } from "../../../mobile/ui/Field";
import { Amount, Group, Meta, Row, Section, SectionAction } from "../../../mobile/ui/Group";
import { MoreMenu } from "../../../mobile/ui/MoreMenu";
import { editIcon } from "../../../mobile/ui/menuIcons";
import { NavBar } from "../../../mobile/ui/NavBar";
import { ActionButton, Actions, Body, DetailHero, Page } from "../../../mobile/ui/Page";
import { DataState } from "./DataState";
import { AssetFormSheet } from "./AssetFormSheet";
import { choiceOf } from "./AssetPicker";
import { LineChart } from "./charts";
import { ConfirmPayoutSheet } from "./ConfirmPayoutSheet";
import { amountHeld, countryName, dayText, daysTo, exact, isZero, money, percent, price, PRICE_SOURCE, quantity, shortDay, signed, signedPercent, yearly } from "./format";
import { InvestAdd } from "./lazySheets";
import { Lazy } from "./layout";
import type { FormKind } from "./operationForm";
import { Change, ClassTile, Facts, Gain, InvestAccountValue } from "./parts";
import { PriceSheet } from "./PriceSheet";
import { OperationRow, PayoutRow } from "./rows";
import { useInstrumentCard, usePortfolio } from "./useInvest";
import { balanceText, useAmountsHidden } from "../../../utils/privacy";

// Один актив: скільки його, скільки він приніс і чому, коли чекати виплат.

const SHOWN = 5;

export default function InvestAsset() {
  useAmountsHidden();
  const { id = "" } = useParams();
  const { data, ...query } = useInstrumentCard(id);
  const navigate = useNavigate();
  usePageTitle(data?.instrument.name ?? "Актив");
  const back = () => (window.history.length > 1 ? navigate(-1) : navigate("/investments/portfolio"));
  if (!data) {
    return (
      <Page>
        <NavBar backLabel="Портфель" onBack={back} />
        <DataState query={query} missing="Такого активу немає." />
      </Page>
    );
  }
  return <Card data={data} onBack={back} />;
}

type Opened = null | "edit" | "price" | FormKind;

function Card({ data, onBack }: { data: InvestInstrumentCard; onBack: () => void }) {
  const isMobile = useIsMobile();
  const { data: portfolio } = usePortfolio();
  const [opened, setOpened] = useState<Opened>(null);
  const [payout, setPayout] = useState<InvestPayout | null>(null);
  const [allPayouts, setAllPayouts] = useState(false);

  const { instrument: x, kind, currency, holdings, result } = data;
  const unit = kind.unit || x.symbol;
  const held = Number(data.quantity) > 0;
  const now = holdings[0];
  const deposit = kind.valuation === "deposit";
  const bond = kind.valuation === "bond";
  const cash = kind.valuation === "currency";
  const matured = !!x.maturity_date && daysTo(x.maturity_date) <= 0;
  const close = () => setOpened(null);
  const accountName = (accountId: string) => portfolio?.accounts.find((a) => a.id === accountId)?.name ?? "";
  const year = yearly(currency, data.xirr, data.xirr_uah, data.xirr_usd);
  const firstDay = data.operations.length ? data.operations[data.operations.length - 1].date : "";
  const settled = firstDay && -daysTo(firstDay) >= 90;
  const upcoming = data.payouts.filter((p) => p.status !== "received");
  const shownPayouts = allPayouts ? upcoming : upcoming.slice(0, SHOWN);
  const points = data.prices.map((p) => ({ date: p.date, main: Number(p.price) }));
  const manualPrice = kind.valuation === "manual" || kind.valuation === "market" || kind.code === "bond";

  const parts = [
    { title: "Зміна ціни", value: result.price, show: true },
    { title: bond ? "Купони" : deposit ? "Відсотки" : "Виплати", value: result.income, show: !isZero(result.income) },
    { title: "Зміна курсу валюти", value: result.fx, show: !isZero(result.fx) },
    { title: "Комісії", value: result.fees, show: !isZero(result.fees) },
  ].filter((p) => p.show);

  return (
    <Page>
      <NavBar
        backLabel="Портфель"
        onBack={onBack}
        trailing={
          <MoreMenu
            label="Дії з активом"
            actions={[
              { label: "Змінити", icon: editIcon, onSelect: () => setOpened("edit") },
              ...(manualPrice ? [{ label: "Вказати ціну", icon: <HiOutlineCurrencyDollar size={20} aria-hidden="true" />, onSelect: () => setOpened("price") }] : []),
            ]}
          />
        }
      />
      <Body>
        <DetailHero
          tile={<ClassTile type={kind.class} size={44} />}
          title={x.name}
          meta={[x.symbol !== x.name && x.symbol, kind.name, x.isin].filter(Boolean).join(", ")}
          amount={held ? money(data.value, currency) : undefined}
          balance
          note={
            held ? (
              <>
                {now ? amountHeld({ ...now, quantity: data.quantity }) : ""}, <Gain value={result.total} currency={currency} /> за весь час
              </>
            ) : (
              <>
                Уже продано. За весь час: <Gain value={result.total} currency={currency} />
              </>
            )
          }
        />

        {held && (
          <Actions>
            {matured && (bond || deposit) ? (
              <ActionButton $primary onClick={() => setOpened("redemption")}>
                {deposit ? "Депозит закрито" : "Облігацію погашено"}
              </ActionButton>
            ) : (
              <>
                <ActionButton onClick={() => setOpened("buy")}>{deposit ? "Поповнити" : "Докупити"}</ActionButton>
                <ActionButton onClick={() => setOpened(deposit ? "redemption" : "sell")}>{deposit ? "Закрити" : "Продати"}</ActionButton>
              </>
            )}
          </Actions>
        )}

        <Facts>
          {held && !cash && (
            <div>
              <dt>Вкладено</dt>
              <dd>{money(data.cost, currency)}</dd>
            </div>
          )}
          {data.asset && !cash && x.currency !== currency && !isZero(data.asset.own.total) && (
            <div>
              <dt>Сам актив, без курсу</dt>
              <dd>
                {signed(data.asset.own.total, x.currency)}
                <small>{signedPercent(data.asset.own_pct)} від купівлі, з виплатами</small>
              </dd>
            </div>
          )}
          {held && now && !deposit && !cash && (
            <div>
              <dt>Ціна за 1 {unit || "шт"}</dt>
              <dd>
                {price(now.price, now.price_currency)}
                <small>{[PRICE_SOURCE[now.price_source] ?? now.price_source, now.price_date && shortDay(now.price_date)].filter(Boolean).join(", ")}</small>
              </dd>
            </div>
          )}
          {deposit && (
            <div>
              <dt>Ставка</dt>
              <dd>{percent(x.rate, 2)}</dd>
            </div>
          )}
          {data.ytm_held && Number(data.ytm_held) !== 0 && (
            <div>
              <dt>Якщо тримати до кінця</dt>
              <dd>
                {percent(data.ytm_held)}
                <small>на рік у {x.currency}, за вашою ціною купівлі</small>
              </dd>
            </div>
          )}
          {!data.ytm_held && year !== null && settled && (
            <div>
              <dt>Дохідність на рік</dt>
              <dd>{signedPercent(year)}</dd>
            </div>
          )}
          {x.maturity_date && (
            <div>
              <dt>{deposit ? "Закінчується" : "Погашення"}</dt>
              <dd>{dayText(x.maturity_date)}</dd>
            </div>
          )}
        </Facts>

        {!isZero(result.total) && parts.length > 1 && (
          <Section title="З чого склався результат">
            <Group>
              {parts.map((p) => (
                <Row key={p.title} title={p.title} trailing={<Change $value={p.value}>{signed(p.value, currency)}</Change>} />
              ))}
            </Group>
          </Section>
        )}

        {shownPayouts.length > 0 && (
          <Section title="Майбутні виплати" action={<SectionAction to="/investments/payouts">Календар</SectionAction>}>
            <Group>
              {shownPayouts.map((p) => (
                <PayoutRow key={p.id} payout={p} withName={false} onConfirm={setPayout} />
              ))}
              {upcoming.length > SHOWN && <Row onClick={() => setAllPayouts(!allPayouts)} title={<span style={{ color: "var(--m-accent)" }}>{allPayouts ? "Згорнути" : `Показати всі ${upcoming.length}`}</span>} />}
            </Group>
          </Section>
        )}

        {points.length > 2 && !deposit && (
          <Section title={cash ? "Курс НБУ" : `Ціна, ${data.price_currency}`}>
            <LineChart points={points} mainName="Ціна" money={(v) => price(v, data.price_currency)} height={isMobile ? 170 : 220} fit idle={`${price(Math.min(...points.map((p) => p.main)), data.price_currency)} – ${price(Math.max(...points.map((p) => p.main)), data.price_currency)} за цей час`} />
          </Section>
        )}

        {data.lots.length > 1 && (
          <Section title="Коли купували">
            <Group>
              {data.lots.map((lot) => (
                <Row
                  key={lot.id}
                  title={dayText(lot.acquired_on)}
                  subtitle={`${deposit ? "" : `${balanceText(quantity(lot.left, unit))} за `}${balanceText(exact(lot.cost, lot.currency))}`}
                  trailing={
                    <>
                      <Amount>{money(lot.value, currency)}</Amount>
                      <Meta>
                        <Gain value={lot.gain} currency={currency} share={lot.gain_pct} />
                      </Meta>
                    </>
                  }
                />
              ))}
            </Group>
          </Section>
        )}

        {holdings.length > 1 && (
          <Section title="Де лежить">
            <Group>
              {holdings.map((h) => (
                <Row key={h.account_id} to={`/investments/portfolio/account/${h.account_id}`} title={accountName(h.account_id)} subtitle={amountHeld(h)} trailing={<Amount>{money(h.value, currency)}</Amount>} />
              ))}
            </Group>
          </Section>
        )}

        {data.operations.length > 0 && (
          <Section title="Операції" action={data.operations.length > SHOWN ? <SectionAction to={`/investments/operations?instrument=${x.id}`}>Усі {data.operations.length}</SectionAction> : undefined}>
            <Group>
              {data.operations.slice(0, SHOWN).map((op) => (
                <OperationRow key={op.id} op={op} of="asset" />
              ))}
            </Group>
          </Section>
        )}

        <Section title="Про актив">
          <Group>
            {holdings.length === 1 && <Row to={`/investments/portfolio/account/${holdings[0].account_id}`} title="Рахунок" trailing={<InvestAccountValue account={portfolio?.accounts.find((a) => a.id === holdings[0].account_id)} empty="" />} chevron />}
            {bond && Number(x.nominal) > 0 && <Row title="Номінал" trailing={<Meta>{exact(x.nominal, x.currency)}</Meta>} />}
            {bond && Number(x.rate) > 0 && <Row title="Купон" trailing={<Meta>{percent(x.rate, 2)} на рік</Meta>} />}
            {held && Number(data.accrued) > 0 && !deposit && <Row title="Накопичений купон" subtitle="Уже враховано в ціні" trailing={<Meta>{exact(data.accrued, x.currency)}</Meta>} />}
            {data.ytm_market && Number(data.ytm_market) !== 0 && <Row title="Дохідність, якщо купити зараз" trailing={<Meta>{percent(data.ytm_market)} на рік</Meta>} />}
            {x.exchange && <Row title="Біржа" trailing={<Meta>{x.exchange}</Meta>} />}
            {x.country && !cash && <Row title="Країна" trailing={<Meta>{countryName(x.country)}</Meta>} />}
            <Row title="Валюта" trailing={<Meta>{x.currency}</Meta>} />
          </Group>
          {x.note && <Footnote>{x.note}</Footnote>}
        </Section>
      </Body>
      <Lazy>
        {opened === "edit" && <AssetFormSheet instrument={x} kind={kind} onClose={close} />}
        {opened === "price" && <PriceSheet instrument={x} unit={unit} onClose={close} />}
        {opened && opened !== "edit" && opened !== "price" && (
          <InvestAdd open onOpenChange={close} start={{ kind: opened, asset: choiceOf(x), ...(now && { accountId: now.account_id }) }} />
        )}
        {payout && <ConfirmPayoutSheet payout={payout} onClose={() => setPayout(null)} />}
      </Lazy>
    </Page>
  );
}
