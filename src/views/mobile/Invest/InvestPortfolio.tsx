import { useState } from "react";
import { HiOutlinePlusCircle } from "react-icons/hi2";
import styled from "styled-components";

import type { AssetClass, InvestHolding } from "../../../services/apiInvest";
import { useIsMobile } from "../../../hooks/useIsMobile";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { Empty, NothingFound } from "../../../mobile/ui/Empty";
import { Amount, Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { MoneyText } from "../../../mobile/ui/Page";
import { LargeTitle, Screen } from "../../../mobile/ui/Screen";
import { SearchField } from "../../../mobile/ui/SearchField";
import { Segmented } from "../../../mobile/ui/Segmented";
import { Tile } from "../../../mobile/ui/Tile";
import { useUrlState } from "../../../mobile/useUrlState";
import { DataState } from "./DataState";
import { AccountSheet } from "./AccountSheet";
import { ACCOUNT_KIND, amountHeld, money, price } from "./format";
import { InvestAdd } from "./lazySheets";
import { Lazy } from "./layout";
import { ClassTile, CurrencySwitch, Gain, InvestAccountTile, Label } from "./parts";
import { useInstruments, useKinds, usePortfolio } from "./useInvest";
import { HideAmounts } from "../../../mobile/ui/HideAmounts";
import { useAmountsHidden } from "../../../utils/privacy";

// Портфель: що є і де лежить. Два погляди на одне й те саме: за активами
// (згруповано за видом) і за рахунками.

const Total = styled.p`
  margin: 0;
  font-size: 34px;
  line-height: 1.1;
  font-weight: 650;
  letter-spacing: -0.035em;
  small {
    font-size: 0.6em;
    color: var(--m-label-2);
  }
`;

/** Той самий актив на двох рахунках — один рядок. Лише для показу, точні суми рахує сервер. */
function merge(holdings: InvestHolding[]) {
  const byAsset = new Map<string, InvestHolding>();
  for (const h of holdings) {
    const key = h.instrument_id || `cash:${h.currency}`;
    const was = byAsset.get(key);
    if (!was) {
      byAsset.set(key, h);
      continue;
    }
    const plus = (name: "quantity" | "value" | "cost" | "gain") => String(Number(was[name]) + Number(h[name]));
    const cost = plus("cost");
    const gain = plus("gain");
    byAsset.set(key, { ...was, account_id: "", quantity: plus("quantity"), value: plus("value"), cost, gain, gain_pct: Number(cost) ? String((Number(gain) / Number(cost)) * 100) : "0" });
  }
  return [...byAsset.values()];
}

export default function InvestPortfolio() {
  useAmountsHidden();
  usePageTitle("Портфель");
  const isMobile = useIsMobile();
  const { data, ...loading } = usePortfolio();
  const { data: instruments = [] } = useInstruments();
  const { data: kinds = [] } = useKinds();
  const [by, setBy] = useUrlState<"assets" | "accounts">("by", "assets", ["assets", "accounts"]);
  const [query, setQuery] = useState("");
  const [sheet, setSheet] = useState<null | "account" | "operation">(null);
  const [past, setPast] = useState(false);

  const sheets = (
    <Lazy>
      {sheet === "account" && <AccountSheet open onOpenChange={() => setSheet(null)} />}
      {sheet === "operation" && <InvestAdd open onOpenChange={() => setSheet(null)} />}
    </Lazy>
  );
  if (!data) {
    return (
      <Screen>
        <LargeTitle title="Портфель" />
        <DataState query={loading} />
      </Screen>
    );
  }

  const { currency } = data;
  const assets = merge(data.holdings);
  const q = query.trim().toLowerCase();
  const shown = assets.filter((h) => !q || h.name.toLowerCase().includes(q) || h.symbol.toLowerCase().includes(q));
  const accounts = data.accounts.filter((a) => !a.is_archived);
  const archived = data.accounts.filter((a) => a.is_archived);
  const held = new Set(assets.map((h) => h.instrument_id));
  const sold = instruments.filter((x) => !held.has(x.id));
  const classOf = (code: string): AssetClass => kinds.find((k) => k.code === code)?.class ?? "other";

  const assetRow = (h: InvestHolding) => {
    const cash = !h.instrument_id;
    const owner = cash && h.account_id ? data.accounts.find((a) => a.id === h.account_id) : undefined;
    return (
      <Row
        key={h.instrument_id || `cash:${h.currency}`}
        to={cash ? (owner ? `/investments/portfolio/account/${owner.id}` : undefined) : `/investments/portfolio/${h.instrument_id}`}
        leading={<ClassTile type={h.class} />}
        title={h.name}
        subtitle={[amountHeld(h), cash ? owner?.name : ["currency", "deposit"].includes(h.kind) ? "" : `по ${price(h.price, h.price_currency)}`].filter(Boolean).join(cash ? ", " : " ")}
        trailing={
          <>
            <Amount>{money(h.value, currency)}</Amount>
            {!cash && (
              <Meta>
                <Gain value={h.gain} currency={currency} />
              </Meta>
            )}
          </>
        }
      />
    );
  };
  const accountRow = (a: (typeof accounts)[number]) => (
    <Row
      key={a.id}
      to={`/investments/portfolio/account/${a.id}`}
      leading={<InvestAccountTile account={a} />}
      title={a.name}
      subtitle={a.connection ? "Оновлюється сам" : ACCOUNT_KIND[a.kind]}
      trailing={<Amount>{money(a.value, currency)}</Amount>}
    />
  );

  return (
    <Screen>
      <LargeTitle title="Портфель" trailing={isMobile ? <CurrencySwitch /> : undefined} />
      {accounts.length > 0 && (
        <div>
          <Label>Коштує зараз</Label>
          <Total>
            <MoneyText value={money(data.value, currency)} />
            <HideAmounts />
          </Total>
        </div>
      )}
      {!isMobile && accounts.length > 0 && <CurrencySwitch />}
      <Segmented
        label="Як показати"
        value={by}
        onChange={setBy}
        options={[
          { value: "assets", label: "Активи" },
          { value: "accounts", label: "Рахунки" },
        ]}
      />
      {by === "assets" ? (
        <>
          {assets.length > 8 && <SearchField value={query} onChange={setQuery} label="Пошук у портфелі" placeholder="Пошук" />}
          {assets.length === 0 && <Empty pose="investytsii" title="Активів ще немає" action={{ label: "Додати перший актив", onClick: () => setSheet("operation") }}>Додайте купівлю або те, що вже маєте.</Empty>}
          {assets.length > 0 && shown.length === 0 && <NothingFound>Спробуйте інше слово.</NothingFound>}
          {data.classes.map((c) => {
            const items = shown.filter((h) => h.class === c.key);
            return (
              items.length > 0 && (
                <Section key={c.key} title={c.name} action={items.length > 1 ? <Meta>{money(c.value, currency)}</Meta> : undefined}>
                  <Group>{items.map(assetRow)}</Group>
                </Section>
              )
            );
          })}
          {sold.length > 0 && !q && (
            <Group>
              <Row onClick={() => setPast(!past)} title="Раніше були" trailing={<Meta>{sold.length}</Meta>} expanded={past} />
              {past && sold.map((x) => <Row key={x.id} to={`/investments/portfolio/${x.id}`} leading={<ClassTile type={classOf(x.kind)} />} title={x.name} subtitle={x.symbol || undefined} />)}
            </Group>
          )}
        </>
      ) : (
        <>
          {accounts.length === 0 && <Empty>Рахунок — це місце, де лежать активи: Дія, банк, брокер, біржа чи власний гаманець.</Empty>}
          <Group>
            {accounts.map(accountRow)}
            <Row onClick={() => setSheet("account")} leading={<Tile icon={<HiOutlinePlusCircle size={20} />} tint="gray" />} title={<span style={{ color: "var(--m-accent)" }}>Додати рахунок</span>} />
          </Group>
          {archived.length > 0 && (
            <Section title="В архіві">
              <Group>{archived.map(accountRow)}</Group>
            </Section>
          )}
        </>
      )}
      {sheets}
    </Screen>
  );
}
