import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { HiOutlineBookOpen, HiOutlinePaperClip, HiPlus } from "react-icons/hi2";
import styled from "styled-components";

import { getAssets } from "../../../services/apiAssets";
import { useBooks } from "../../../hooks/useBooks";
import { useExchangeRates } from "../../../hooks/useExchangeRates";
import { useMoneyScope } from "../../../hooks/useMoneyScope";
import type { Asset } from "../../../types";
import { useSettings } from "../../../context/SettingsContext";
import { formatMoney } from "../../../utils/helpers";
import { Chip, ChipRow } from "../../../mobile/ui/Chips";
import { ConfirmSheet } from "../../../mobile/ui/ConfirmSheet";
import { Amount, Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { ScreenState } from "../../../mobile/ui/Loader";
import { NavBar, NavButton } from "../../../mobile/ui/NavBar";
import { LargeTitle } from "../../../mobile/ui/Screen";
import { ScopeSwitch } from "../../../mobile/ui/ScopeSwitch";
import { SearchField } from "../../../mobile/ui/SearchField";
import { Tile } from "../../../mobile/ui/Tile";
import { booksCount } from "../Books/books";
import { AssetFormSheet } from "./AssetFormSheet";
import {
  FOR_SALE,
  ASSET_SORTS,
  assetFilters,
  assetPhotos,
  assetType,
  dateLabel,
  filterAssets,
  groupByType,
  isThing,
  matchesFilter,
  valueNow,
  type AssetSort,
} from "./assets";
import { useUrlState } from "../../../mobile/useUrlState";
import { plural } from "../../../mobile/plural";
import { Page, Body, MoneyText, SortPick } from "../../../mobile/ui/Page";
import { Empty, NothingFound } from "../../../mobile/ui/Empty";

// Активи: скільки все коштує зараз, речі, транспорт і нерухомість; продані окремо.

const Tone = styled.span<{ $tone: "ok" | "bad" }>`
  color: ${(p) => (p.$tone === "bad" ? "var(--m-warn)" : "inherit")};
`;

const Clip = styled.span`
  display: inline-block;
  margin-left: 6px;
  vertical-align: -2px;
`;

const Total = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 15px;
  line-height: 1.4;
  color: var(--m-label-2);

  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }

  p {
    margin: 0;
    text-wrap: pretty;
  }

  p:empty {
    display: none;
  }

  strong {
    font-size: 34px;
    line-height: 1.1;
    font-weight: 650;
    letter-spacing: -0.03em;
    color: var(--m-label);
    overflow-wrap: anywhere;
  }

  strong small {
    font-size: 0.6em;
    color: var(--m-label-2);
  }
`;

const SORTS = ASSET_SORTS.map((s) => s.value);

export default function MobileAssets() {
  const navigate = useNavigate();
  const { language, currency } = useSettings();
  const { convert } = useExchangeRates();
  const { owner, isMine } = useMoneyScope();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useUrlState<AssetSort>("sort", "purchase_date-desc", SORTS);
  const [picked, setFilter] = useUrlState<string>("show", "");
  const [sortOpen, setSortOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [now] = useState(() => Date.now());

  const { data: assets = [], isLoading } = useQuery({
    queryKey: ["assets"],
    queryFn: getAssets,
  });
  const { data: books } = useBooks();
  const mine = useMemo(() => (owner ? assets.filter((a) => a.user_id === owner) : assets), [assets, owner]);
  const filters = assetFilters(mine, now);
  // Активів цього виду могло вже не лишитись.
  const filter = filters.some((f) => f.value === picked) ? picked : "";
  const found = filterAssets(
    filter ? mine.filter((a) => matchesFilter(a, filter, now)) : mine,
    query,
    sort,
    (a) => convert(valueNow(a), a.currency, currency) ?? valueNow(a),
  );
  const visible = found.filter((a) => !a.is_sold);
  const sold = found.filter((a) => a.is_sold);

  const money = (minor: number, cur = currency) => formatMoney(minor, cur, language, false);
  const sum = (value: (a: Asset) => number, list = visible) => list.reduce((n, a) => n + (convert(value(a), a.currency, currency) ?? 0), 0);
  const worth = sum(valueNow);
  const bought = sum((a) => a.price);
  const groups =
    sort === "type"
      ? groupByType(visible).map((g) => ({ ...g, label: `${g.label}, ${money(sum(valueNow, g.assets))}` }))
      : visible.length > 0
        ? [{ label: `${visible.length} ${plural(visible.length, "актив", "активи", "активів")}`, assets: visible }]
        : [];
  const noRate = visible.filter((a) => convert(1, a.currency, currency) === undefined).length;

  const row = (asset: Asset) => {
    const type = assetType(asset.type);
    const photos = assetPhotos(asset);
    const hasWarranty = !asset.is_sold && isThing(asset.type) && !!asset.warranty_end;
    const expired = hasWarranty && now > (asset.warranty_end ?? 0);
    const details = asset.is_sold
      ? asset.sold_date && `, продано\u00a0${dateLabel(asset.sold_date)}`
      : !hasWarranty && `, куплено\u00a0${dateLabel(asset.purchase_date)}`;
    return (
      <Row
        key={asset.id}
        to={`/assets/${asset.id}`}
        leading={<Tile icon={<type.Icon size={22} />} tint="gray" size={40} />}
        title={asset.name}
        subtitle={
          <>
            {type.label}
            {details}
            {hasWarranty && (
              <Tone $tone={expired ? "bad" : "ok"}>
                {expired ? ", гарантія\u00a0минула" : `, гарантія до\u00a0${dateLabel(asset.warranty_end)}`}
              </Tone>
            )}
            {photos.length > 0 && (
              <Clip>
                <HiOutlinePaperClip size={13} aria-label="Є фото" />
              </Clip>
            )}
          </>
        }
        wrapSubtitle
        trailing={
          <>
            <Amount $tone={asset.is_sold ? "muted" : "default"}>{money(valueNow(asset), asset.currency)}</Amount>
            {asset.for_sale && !asset.is_sold && filter !== FOR_SALE && <Meta>Можна продати</Meta>}
          </>
        }
        chevron
      />
    );
  };

  return (
    <Page>
      <NavBar
        backLabel="Ще"
        onBack={() => navigate("/more")}
        trailing={
          <NavButton type="button" aria-label="Новий актив" onClick={() => setCreating(true)}>
            <HiPlus size={24} />
          </NavButton>
        }
      />
      <Body>
        <LargeTitle title="Активи" />

        {assets.length > 0 && (
          <Total>
            <header>
              <p>Коштує зараз</p>
              <ScopeSwitch />
            </header>
            <strong>
              <MoneyText value={money(worth)} />
            </strong>
            <p>
              {worth !== bought && `Куплено за ${money(bought)}.`}
              {noRate > 0 && ` Без ${noRate} ${plural(noRate, "активу", "активів", "активів")}: немає курсу валюти.`}
            </p>
          </Total>
        )}

        {assets.length > 0 && (
          <SearchField value={query} onChange={setQuery} label="Пошук активів" />
        )}
        {filters.length > 0 && (
          <ChipRow role="group" aria-label="Які активи показати">
            <Chip $active={!filter} onClick={() => setFilter("")}>
              Усі
            </Chip>
            {filters.map((f) => (
              <Chip key={f.value} $active={filter === f.value} onClick={() => setFilter(filter === f.value ? "" : f.value)}>
                {f.label}
              </Chip>
            ))}
          </ChipRow>
        )}

        {isLoading && <ScreenState loading />}

        {!isLoading && books && !query && !filter && (
          <Group>
            <Row
              to="/assets/books"
              leading={<Tile icon={<HiOutlineBookOpen size={22} />} tint="gray" size={40} />}
              title="Книги"
              subtitle={books.length > 0 ? booksCount(books.length) : "Домашня бібліотека"}
              chevron
            />
          </Group>
        )}

        {groups.map((group, index) => (
          <Section
            key={group.label}
            caption={group.label}
            action={
              index === 0 && (
                <SortPick onClick={() => setSortOpen(true)} label={ASSET_SORTS.find((s) => s.value === sort)?.label} />
              )
            }
          >
            <Group>{group.assets.map(row)}</Group>
          </Section>
        ))}

        {sold.length > 0 && (
          <Section caption="Продані">
            <Group>{sold.map(row)}</Group>
          </Section>
        )}

        {!isLoading && assets.length === 0 && (
          <Empty pose="aktyvy" title="Що у вас є?" action={{ label: "Додати актив", onClick: () => setCreating(true) }}>
            Додайте першу річ, авто чи нерухомість, щоб бачити гарантію й витрати на
            володіння.
          </Empty>
        )}
        {!isLoading && assets.length > 0 && found.length === 0 && (
          mine.length === 0 ? <Empty pose="aktyvy" title={isMine ? "Ваших активів тут ще немає" : "У цієї людини активів ще немає"} /> : <NothingFound />
        )}
      </Body>

      <ConfirmSheet
        open={sortOpen}
        onOpenChange={setSortOpen}
        message="Сортувати активи"
        actions={ASSET_SORTS.map((s) => ({
          label: s.value === sort ? `✓ ${s.label}` : s.label,
          onSelect: () => setSort(s.value),
        }))}
      />
      {creating && (
        <AssetFormSheet open={creating} onOpenChange={(open) => !open && setCreating(false)} />
      )}
    </Page>
  );
}
