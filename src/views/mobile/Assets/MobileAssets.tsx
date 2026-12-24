import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { HiOutlinePaperClip, HiPlus } from "react-icons/hi2";
import styled from "styled-components";

import { getAssets } from "../../../services/apiAssets";
import { useSettings } from "../../../context/SettingsContext";
import { formatMoney } from "../../../utils/helpers";
import { ConfirmSheet } from "../../../mobile/ui/ConfirmSheet";
import { Amount, Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { ScreenState } from "../../../mobile/ui/Loader";
import { NavBar, NavButton } from "../../../mobile/ui/NavBar";
import { LargeTitle } from "../../../mobile/ui/Screen";
import { SearchField } from "../../../mobile/ui/SearchField";
import { Tile } from "../../../mobile/ui/Tile";
import { AssetFormSheet } from "./AssetFormSheet";
import {
  ASSET_SORTS,
  assetPhotos,
  assetType,
  dateLabel,
  filterAssets,
  isThing,
  type AssetSort,
} from "./assets";
import { useUrlState } from "../../../mobile/useUrlState";
import { plural } from "../../../mobile/plural";
import { Page, Body, SortButton } from "../../../mobile/ui/Page";
import { Empty } from "../../../mobile/ui/Empty";

// Активи: речі, транспорт, нерухомість — ціна, дата покупки, гарантія.

const Tone = styled.span<{ $tone: "ok" | "bad" }>`
  color: ${(p) => (p.$tone === "bad" ? "var(--m-warn)" : "inherit")};
`;

const Clip = styled.span`
  display: inline-block;
  margin-left: 6px;
  vertical-align: -2px;
`;

const SORTS = ASSET_SORTS.map((s) => s.value);

export default function MobileAssets() {
  const navigate = useNavigate();
  const { language } = useSettings();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useUrlState<AssetSort>("sort", "purchase_date-desc", SORTS);
  const [sortOpen, setSortOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [now] = useState(() => Date.now());

  const { data: assets = [], isLoading } = useQuery({
    queryKey: ["assets"],
    queryFn: getAssets,
  });
  const visible = useMemo(() => filterAssets(assets, query, sort), [assets, query, sort]);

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
          <SearchField value={query} onChange={setQuery} label="Пошук активів" />
        )}

        {isLoading && <ScreenState loading>Завантаження…</ScreenState>}

        {visible.length > 0 && (
          <Section
            caption={`${visible.length} ${plural(visible.length, "актив", "активи", "активів")}`}
            action={
              <SortButton onClick={() => setSortOpen(true)}>
                {ASSET_SORTS.find((s) => s.value === sort)?.label}
              </SortButton>
            }
          >
            <Group>
              {visible.map((asset) => {
                const type = assetType(asset.type);
                const photos = assetPhotos(asset);
                const hasWarranty = isThing(asset.type) && !!asset.warranty_end;
                const expired = hasWarranty && now > (asset.warranty_end ?? 0);
                return (
                  <Row
                    key={asset.id}
                    to={`/assets/${asset.id}`}
                    leading={<Tile icon={<type.Icon size={22} />} tint="gray" size={40} />}
                    title={asset.name}
                    subtitle={
                      <>
                        {type.label}
                        {!asset.is_sold && !hasWarranty && `, куплено\u00a0${dateLabel(asset.purchase_date)}`}
                        {!asset.is_sold && hasWarranty && (
                          <Tone $tone={expired ? "bad" : "ok"}>
                            {expired ? ", гарантія\u00a0минула" : `, гарантія\u00a0до\u00a0${dateLabel(asset.warranty_end)}`}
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
                        <Amount>{formatMoney(asset.price, asset.currency, language, false)}</Amount>
                        {asset.is_sold && <Meta>Продано</Meta>}
                      </>
                    }
                    chevron
                  />
                );
              })}
            </Group>
          </Section>
        )}

        {!isLoading && assets.length === 0 && (
          <Empty action={{ label: "Додати актив", onClick: () => setCreating(true) }}>
            Додайте першу річ, авто чи нерухомість, щоб бачити гарантію й витрати на
            володіння.
          </Empty>
        )}
        {!isLoading && assets.length > 0 && visible.length === 0 && (
          <Empty>Нічого не знайдено</Empty>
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
