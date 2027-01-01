import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { HiOutlineArrowUturnLeft, HiOutlineBanknotes, HiOutlineDocumentText, HiOutlinePhoto } from "react-icons/hi2";
import styled from "styled-components";

import type { Transaction } from "../../../types";
import { getAccountsApi } from "../../../services/apiAccounts";
import { cancelAssetSale, deleteAsset, getAssetById, getFuelStatsApi } from "../../../services/apiAssets";
import { getCategoriesApi } from "../../../services/apiCategories";
import { getTransactionsApi } from "../../../services/apiTransactions";
import { getUsersApi } from "../../../services/apiUsers";
import { useSettings } from "../../../context/SettingsContext";
import { usePageTitle } from "../../../hooks/usePageTitle";
import type { TransactionListItem } from "../../../hooks/Transactions/useTransactionItem";
import { formatMoney, getUploadedFileUrl } from "../../../utils/helpers";
import { Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { ScreenState } from "../../../mobile/ui/Loader";
import { MoreMenu } from "../../../mobile/ui/MoreMenu";
import { deleteIcon, editIcon } from "../../../mobile/ui/menuIcons";
import { NavBar } from "../../../mobile/ui/NavBar";
import { PhotoViewer } from "../../../mobile/ui/PhotoViewer";
import { Tile } from "../../../mobile/ui/Tile";
import { TxRow } from "../../../mobile/ui/TxRow";
import { AssetFormSheet } from "./AssetFormSheet";
import { SellSheet } from "./SellSheet";
import {
  ASSET_KEYS,
  SALE_KEYS,
  assetPhotos,
  assetType,
  dateLabel,
  isCar,
  isRealEstate,
  isThing,
  nextService,
  valueNow,
  warranty,
} from "./assets";
import { daysText, plural } from "../../../mobile/plural";
import { Body, DetailHero, Page, ProgressBar } from "../../../mobile/ui/Page";
import { Empty } from "../../../mobile/ui/Empty";

// Актив: вартість, характеристики (авто / нерухомість), вартість володіння,
// гарантія з прогресом, документи, фото й історія операцій.

const PhotoStrip = styled.button`
  position: relative;
  display: block;
  width: 100%;
  padding: 0;
  border: none;
  border-radius: var(--m-radius-group);
  overflow: hidden;
  background: var(--m-fill);
  cursor: pointer;

  img {
    display: block;
    width: 100%;
    max-height: 240px;
    object-fit: cover;
  }

  span {
    position: absolute;
    right: 10px;
    bottom: 10px;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 4px 10px;
    border-radius: 12px;
    font-size: 13px;
    color: #fff;
    background: rgba(0, 0, 0, 0.55);
  }
`;

const Tone = styled.span<{ $tone: "ok" | "warn" | "bad" }>`
  font-weight: 600;
  color: ${(p) =>
    p.$tone === "ok" ? "var(--m-accent)" : p.$tone === "warn" ? "var(--m-warn)" : "var(--m-warn)"};
`;

const Sub = styled.span`
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 4px;
`;

const Mono = styled.span`
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 15px;
  word-break: break-all;
`;

const lifeText = (months: number) => {
  const years = months / 12;
  return Number.isInteger(years)
    ? `${years} ${plural(years, "рік", "роки", "років")}`
    : `${months} ${plural(months, "місяць", "місяці", "місяців")}`;
};

export default function MobileAsset() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { language } = useSettings();
  const [editing, setEditing] = useState(false);
  const [selling, setSelling] = useState(false);
  const [viewer, setViewer] = useState(false);
  const queryClient = useQueryClient();
  const [now] = useState(() => Date.now());

  const { data: asset, isLoading } = useQuery({
    queryKey: ["asset", id],
    queryFn: () => getAssetById(id),
    enabled: !!id,
    retry: false,
  });
  const { data: txData } = useQuery({
    queryKey: ["transactions", { asset_id: id }],
    queryFn: () => getTransactionsApi({ asset_id: id, limit: 100 }),
    enabled: !!id,
  });
  const { data: fuel } = useQuery({
    queryKey: ["asset", id, "fuel"],
    queryFn: () => getFuelStatsApi(id),
    enabled: !!asset && isCar(asset.type),
    retry: false,
  });
  const { data: categories = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: getCategoriesApi,
  });
  const { data: accounts = [] } = useQuery({
    queryKey: ["accounts"],
    queryFn: getAccountsApi,
  });
  const { data: members = [] } = useQuery({ queryKey: ["users"], queryFn: getUsersApi });
  usePageTitle(asset?.name ?? "Актив");

  const refresh = (keys: string[]) => Promise.all(keys.map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
  const remove = useMutation({
    mutationFn: () => deleteAsset(id),
    onSuccess: () => {
      navigate("/assets", { replace: true });
      queryClient.removeQueries({ queryKey: ["asset", id] });
      void refresh(ASSET_KEYS.filter((key) => key !== "asset"));
    },
    onError: () => toast.error("Не вдалося видалити актив"),
  });
  const cancelSale = useMutation({
    mutationFn: () => cancelAssetSale(id),
    onSuccess: async () => {
      await refresh(SALE_KEYS);
      toast.success("Продаж скасовано");
    },
    onError: () => toast.error("Не вдалося скасувати продаж"),
  });

  if (!asset) {
    return (
      <Page>
        <NavBar backLabel="Активи" onBack={() => navigate("/assets")} />
        <ScreenState detail loading={isLoading}>Актив не знайдено</ScreenState>
      </Page>
    );
  }

  const type = assetType(asset.type);
  const money = (minor: number) => formatMoney(minor, asset.currency, language, false);
  const photos = assetPhotos(asset).map((p) => getUploadedFileUrl(p.path)).filter(Boolean) as string[];
  const docs = asset.documents ?? [];
  const history: Transaction[] = txData?.data ?? [];
  const guarantee = isThing(asset.type) ? warranty(asset.purchase_date, asset.warranty_end, now) : null;

  // Вартість володіння: покупка + витрати на утримання − доходи від активу.
  const maintenance =
    asset.stats?.total_expenses ??
    history
      .filter((t) => t.type === "expense" && t.date > asset.purchase_date + 1000)
      .reduce((n, t) => n + t.amount, 0);
  const income =
    asset.stats?.total_income ??
    history.filter((t) => t.type === "income").reduce((n, t) => n + t.amount, 0);
  const tco = asset.stats?.tco ?? asset.price + maintenance - income;
  const owner = members.length > 1 ? members.find((m) => m.id === asset.user_id) : undefined;
  const service = nextService(asset);
  const number = (value: number) => value.toLocaleString("uk-UA");
  // Уся вартість кілометра: за тим, скільки проїхали відтоді, як авто додали.
  const driven = (asset.mileage ?? 0) - (asset.initial_mileage ?? 0);
  const perKm = asset.initial_mileage && driven >= 500 && maintenance > 0 ? maintenance / driven : 0;
  const valueNote = asset.is_sold
    ? `Продано${asset.sold_date ? ` ${dateLabel(asset.sold_date)}` : ""}`
    : asset.current_price
      ? `Ваша оцінка${asset.current_price_at ? ` від ${dateLabel(asset.current_price_at)}` : ""}`
      : asset.estimated_life
        ? "Поточна вартість з урахуванням зносу"
        : "Поточна вартість за ціною покупки";
  const guaranteeColor = guarantee?.expired
    ? "var(--m-warn)"
    : guarantee?.expiring
      ? "var(--m-warn)"
      : "var(--m-accent)";

  return (
    <Page>
      <NavBar
        backLabel="Активи"
        onBack={() => navigate("/assets")}
        trailing={
          <MoreMenu
            label="Дії з активом"
            disabled={remove.isPending || cancelSale.isPending}
            actions={[
              { label: "Змінити", icon: editIcon, onSelect: () => setEditing(true) },
              asset.is_sold
                ? {
                    label: "Скасувати продаж",
                    icon: <HiOutlineArrowUturnLeft size={20} aria-hidden="true" />,
                    confirm: asset.sale_transaction_id
                      ? "Актив повернеться до ваших, а записаний із продажу дохід буде видалено."
                      : "Актив повернеться до ваших.",
                    onSelect: () => cancelSale.mutate(),
                  }
                : { label: "Продано", icon: <HiOutlineBanknotes size={20} aria-hidden="true" />, onSelect: () => setSelling(true) },
              {
                label: "Видалити актив",
                icon: deleteIcon,
                destructive: true,
                confirm: `Видалити «${asset.name}» разом із фото й документами? Операції залишаться.`,
                onSelect: () => remove.mutate(),
              },
            ]}
          />
        }
      />
      <Body>
        <DetailHero
          tile={<Tile icon={<type.Icon size={26} />} tint="gray" size={48} />}
          title={asset.name}
          meta={asset.is_sold ? `${type.label}, продано` : asset.for_sale ? `${type.label}, можна продати` : type.label}
          amount={money(valueNow(asset))}
          note={valueNote}
        />

        {photos.length > 0 && (
          <PhotoStrip type="button" aria-label="Відкрити фото" onClick={() => setViewer(true)}>
            <img src={photos[0]} alt="" height={240} />
            {photos.length > 1 && (
              <span>
                <HiOutlinePhoto size={14} /> +{photos.length - 1}
              </span>
            )}
          </PhotoStrip>
        )}

        <Group>
          <Row title="Дата покупки" trailing={dateLabel(asset.purchase_date)} />
          <Row title="Ціна покупки" trailing={money(asset.price)} />
          {asset.purchase_transaction_id && <Row to={`/transactions/${asset.purchase_transaction_id}`} title="Операція з чеком" chevron />}
          {!!asset.estimated_life && !asset.is_sold && (
            <Row
              title="З урахуванням зносу"
              subtitle={`Строк служби ${lifeText(asset.estimated_life)}`}
              trailing={money(asset.book_value ?? asset.price)}
            />
          )}
          {owner && <Row title="Власник" trailing={owner.name} />}
          {isThing(asset.type) && (
            <Row title="Серійний номер" trailing={<Mono>{asset.serial_number || "—"}</Mono>} />
          )}
          {asset.note && <Row title="Примітка" subtitle={asset.note} wrapSubtitle />}
        </Group>

        {isCar(asset.type) && (
          <Section caption="Транспорт">
            <Group>
              <Row
                title="Пробіг"
                trailing={asset.mileage ? `${asset.mileage.toLocaleString("uk-UA")} км` : "—"}
              />
              <Row title="VIN-код" trailing={<Mono>{asset.vin_code || "—"}</Mono>} />
              <Row title="Страховка до" trailing={dateLabel(asset.insurance_expiry)} />
              <Row
                title="Останнє ТО"
                trailing={
                  asset.last_service_date && asset.last_service_mileage
                    ? `${dateLabel(asset.last_service_date)}, ${asset.last_service_mileage.toLocaleString("uk-UA")}\u00a0км`
                    : dateLabel(asset.last_service_date)
                }
              />
              {service && !asset.is_sold && <Row title="Наступне ТО" trailing={service} />}
            </Group>
          </Section>
        )}

        {isCar(asset.type) && ((fuel?.fills ?? 0) > 0 || perKm > 0) && (
          <Section caption="Витрата й ціна кілометра">
            <Group>
              {!!fuel?.fills && (
                <Row
                  title="Пальне на 100 км"
                  subtitle={
                    !fuel.km
                      ? "Порахуємо після двох повних баків із пробігом"
                      : fuel.km === fuel.last_km
                        ? `За ${number(fuel.km)} км`
                        : `За ${number(fuel.km)} км. Останні ${number(fuel.last_km)} км: ${number(fuel.last_100)} л`
                  }
                  wrapSubtitle
                  trailing={fuel.km ? `${number(fuel.per_100)} л` : "—"}
                />
              )}
              {!!fuel?.per_km && <Row title="Пальне на 1 км" trailing={formatMoney(fuel.per_km, fuel.currency, language)} />}
              {perKm > 0 && <Row title="Усі витрати на 1 км" subtitle={`З ТО, ремонтом і страховкою, за ${number(driven)} км`} wrapSubtitle trailing={formatMoney(perKm, asset.currency, language)} />}
            </Group>
          </Section>
        )}

        {isRealEstate(asset.type) && (
          <Section caption="Нерухомість">
            <Group>
              <Row title="Адреса" subtitle={asset.address || "—"} wrapSubtitle />
              <Row title="Площа" trailing={asset.area ? `${asset.area} м²` : "—"} />
              <Row title="Кадастровий №" trailing={<Mono>{asset.cadastral_num || "—"}</Mono>} />
            </Group>
          </Section>
        )}

        <Section caption="Вартість володіння">
          <Group>
            <Row title="Покупка" trailing={money(asset.price)} />
            <Row title="Обслуговування" trailing={`${maintenance ? "+" : ""}${money(maintenance)}`} />
            {income > 0 && <Row title="Доходи від активу" trailing={`−${money(income)}`} />}
            <Row title={<strong>Разом</strong>} trailing={<strong>{money(tco)}</strong>} />
          </Group>
        </Section>

        {isThing(asset.type) && (
          <Section caption="Гарантія">
            <Group>
              {guarantee ? (
                <Row
                  title={dateLabel(asset.warranty_end)}
                  subtitle={
                    <Sub>
                      <ProgressBar pct={guarantee.percent} color={guaranteeColor} />
                      {dateLabel(asset.purchase_date)} → {dateLabel(asset.warranty_end)} ·{" "}
                      {Math.round(guarantee.percent)}%
                    </Sub>
                  }
                  trailing={
                    <Tone $tone={guarantee.expired ? "bad" : guarantee.expiring ? "warn" : "ok"}>
                      {guarantee.expired
                        ? "Минула"
                        : guarantee.expiring
                          ? "Спливає"
                          : daysText(guarantee.daysLeft)}
                    </Tone>
                  }
                />
              ) : (
                <Row title="Гарантія не вказана" />
              )}
            </Group>
          </Section>
        )}

        {docs.length > 0 && (
          <Section caption={`Документи · ${docs.length}`}>
            <Group>
              {docs.map((doc) => (
                <Row
                  key={doc.id}
                  onClick={() => window.open(getUploadedFileUrl(doc.path), "_blank", "noopener")}
                  leading={<HiOutlineDocumentText size={24} color="var(--m-label-2)" />}
                  title={doc.name}
                  trailing={<Meta>Відкрити</Meta>}
                />
              ))}
            </Group>
          </Section>
        )}

        <Section caption={history.length ? `Історія · ${history.length}` : "Історія"}>
          {history.length > 0 ? (
            <Group>
              {history.map((tx) => (
                <TxRow
                  key={tx.id}
                  transaction={tx as unknown as TransactionListItem}
                  categories={categories}
                  accounts={accounts}
                  showDay
                />
              ))}
            </Group>
          ) : (
            <Empty>З цим активом ще немає операцій: ремонт, обслуговування чи дохід.</Empty>
          )}
        </Section>
      </Body>

      {editing && (
        <AssetFormSheet
          open={editing}
          onOpenChange={(open) => !open && setEditing(false)}
          asset={asset}
        />
      )}
      {selling && <SellSheet asset={asset} onClose={() => setSelling(false)} />}
      {viewer && photos.length > 0 && (
        <PhotoViewer urls={photos} startIndex={0} onClose={() => setViewer(false)} />
      )}
    </Page>
  );
}
