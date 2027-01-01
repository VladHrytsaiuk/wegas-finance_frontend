import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { uk } from "date-fns/locale";
import { useNavigate } from "react-router-dom";
import styled from "styled-components";

import { useSettings } from "../../../context/SettingsContext";
import { Block, Column, Columns } from "../../../desktop/Board";
import { useIsMobile } from "../../../hooks/useIsMobile";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { plural } from "../../../mobile/plural";
import { Empty } from "../../../mobile/ui/Empty";
import { Footnote } from "../../../mobile/ui/Field";
import { Amount, Group, Row, Section } from "../../../mobile/ui/Group";
import { ScreenState } from "../../../mobile/ui/Loader";
import { NavBar } from "../../../mobile/ui/NavBar";
import { Body, Page } from "../../../mobile/ui/Page";
import { LargeTitle } from "../../../mobile/ui/Screen";
import { Segmented } from "../../../mobile/ui/Segmented";
import { Tile } from "../../../mobile/ui/Tile";
import { useUrlState } from "../../../mobile/useUrlState";
import { formatMoney } from "../../../utils/helpers";
import { getCategoriesApi } from "../../../services/apiCategories";
import { getPricesApi, type PriceItem } from "../../../services/apiPrices";
import { MoreLabel } from "../Statistics/parts";
import { changeText, packChange, perText } from "./prices";
import { PriceSheet } from "./PriceSheet";

// Особиста інфляція: на скільки подорожчало саме те, що купує родина. Ті самі товари
// за останні три місяці й за такі самі три місяці раніше.

const SPANS: Record<string, { label: string; change: string }> = {
  "12": { label: "Рік тому", change: "за рік" },
  "6": { label: "Пів року тому", change: "за пів року" },
  "3": { label: "3 місяці тому", change: "за 3 місяці" },
};

/** Скільки товарів показуємо одразу; решта — за кнопкою. */
const TOP_ITEMS = 8;

const Total = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 15px;
  line-height: 1.4;
  color: var(--m-label-2);

  strong {
    font-variant-numeric: normal;
    font-size: 38px;
    line-height: 1.1;
    font-weight: 650;
    letter-spacing: -0.03em;
    color: var(--m-label);
  }
`;

const monthText = (month: string) => format(parseISO(`${month}-01`), "LLLL yyyy", { locale: uk });

export default function MobilePrices() {
  usePageTitle("Моя інфляція");
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { currency, language } = useSettings();
  const [asked, setSpan] = useUrlState<string>("months", "");
  const [opened, setOpened] = useState<PriceItem | null>(null);
  const [all, setAll] = useState<Record<string, boolean>>({});
  const { data: categories = [] } = useQuery({ queryKey: ["categories"], queryFn: getCategoriesApi });
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["stats", "prices", currency, asked],
    queryFn: () => getPricesApi(asked || undefined),
    placeholderData: keepPreviousData,
  });

  const title = <LargeTitle title="Моя інфляція" />;
  const state = isLoading ? (
    <ScreenState loading />
  ) : isError ? (
    <Empty pose="pomylka" title="Не вдалося порівняти ціни" action={{ label: "Повторити", onClick: () => void refetch() }}>
      Перевірте звʼязок і спробуйте ще раз.
    </Empty>
  ) : !data ? (
    <Empty pose="podorozhchalo" title="Порівняння цін скоро буде">Сервер ще на старій версії. Після оновлення воно зʼявиться тут саме.</Empty>
  ) : data.months === 0 ? (
    <Empty pose="cheky" title="Порівнювати ще немає з чим" action={{ label: "До чеків", onClick: () => navigate("/inbox") }}>
      Потрібні чеки з товарами щонайменше за чотири місяці. Коли пʼять товарів повторяться, тут буде видно, як змінилися їхні ціни.
    </Empty>
  ) : null;

  const ready = data && !state ? data : null;
  const money = (minor: number, cents = false) => formatMoney(minor, ready?.currency ?? currency, language, cents);
  // Ціна товару без копійок нічого не скаже: 52,40 і 52,90 — різні.
  const price = (minor: number) => money(minor, true);
  const span = SPANS[String(ready?.months)] ?? SPANS["12"];

  const main = ready && (
    <>
      {ready.spans.length > 1 && (
        <Segmented
          label="З чим порівняти"
          options={ready.spans.map((s) => ({ value: String(s), label: SPANS[s]?.label ?? `${s} міс.` }))}
          value={String(ready.months)}
          onChange={setSpan}
        />
      )}
      <Total>
        <span>
          {ready.change < 0 ? "Ваші покупки подешевшали" : ready.change > 0 ? "Ваші покупки подорожчали" : "Ціни ваших покупок не змінилися"} {span.change}
        </span>
        <strong>{changeText(ready.change)}</strong>
      </Total>
      <Group>
        <Row title={span.label} subtitle="Ті самі товари" trailing={<Amount>{money(ready.before)}</Amount>} />
        <Row title="Тепер" subtitle="Куплено за три місяці" trailing={<Amount>{money(ready.spent)}</Amount>} />
        {ready.official !== null && ready.official_to && (
          <Row title={`Офіційна інфляція ${span.change}`} subtitle={`${monthText(ready.official_to)}, дані НБУ`} trailing={<Amount>{changeText(ready.official)}</Amount>} />
        )}
      </Group>
      <Footnote>
        Порівняно {ready.items.length} {plural(ready.items.length, "товар", "товари", "товарів")}, які ви купували тоді й тепер: {Math.round((ready.spent / Math.max(ready.receipts, 1)) * 100)}% суми
        товарів із чеків за три місяці.
        {ready.months < 12 && " Овочі та фрукти дорожчають і дешевшають за сезоном, тож точніше буде порівняння з минулим роком."}
      </Footnote>
    </>
  );

  const byCategory = ready && ready.categories.length > 1 && (
    <Section title="За категоріями">
      <Group>
        {ready.categories.map((c) => {
          const category = categories.find((x) => x.id === c.id);
          return (
            <Row
              key={c.id}
              leading={<Tile iconName={category?.icon} color={category?.color} />}
              title={category?.name ?? "Без категорії"}
              subtitle={`${money(c.before)} → ${money(c.spent)}`}
              trailing={<Amount>{changeText(c.change)}</Amount>}
            />
          );
        })}
      </Group>
    </Section>
  );

  const list = (name: string, items: PriceItem[]) =>
    items.length > 0 && (
      <Section title={name}>
        <Group>
          {(all[name] ? items : items.slice(0, TOP_ITEMS)).map((item, i) => {
            const pack = packChange(item);
            return (
              <Row
                key={`${item.name}-${item.now_size}-${i}`}
                onClick={() => setOpened(item)}
                title={item.name}
                subtitle={`${price(item.was)} → ${price(item.now)}${perText(item)}${pack ? `, упаковка ${pack}` : ""}`}
                wrapSubtitle
                trailing={<Amount>{changeText(item.change)}</Amount>}
                chevron
              />
            );
          })}
          {items.length > TOP_ITEMS && (
            <Row
              onClick={() => setAll((was) => ({ ...was, [name]: !was[name] }))}
              title={<MoreLabel>{all[name] ? "Згорнути" : `Показати всі ${items.length}`}</MoreLabel>}
            />
          )}
        </Group>
      </Section>
    );
  const goods = ready && (
    <>
      {list("Подорожчало", ready.items.filter((x) => x.change > 0))}
      {list("Подешевшало", ready.items.filter((x) => x.change < 0))}
      {list("Без змін", ready.items.filter((x) => x.change === 0))}
    </>
  );

  return (
    <Page>
      {isMobile ? (
        <>
          <NavBar backLabel="Статистика" onBack={() => navigate("/statistics")} />
          <Body>
            {title}
            {state}
            {main}
            {byCategory}
            {goods}
          </Body>
        </>
      ) : (
        <Columns>
          <Column style={state ? { gridColumn: "1 / -1" } : undefined}>
            <Block $fill={!!state}>
              {title}
              {state}
              {main}
            </Block>
            {byCategory && <Block>{byCategory}</Block>}
          </Column>
          {!state && (
            <Column>
              <Block>{goods}</Block>
            </Column>
          )}
        </Columns>
      )}
      {opened && <PriceSheet item={opened} then={span.label} money={price} onClose={() => setOpened(null)} />}
    </Page>
  );
}
