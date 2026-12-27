import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { HiPlus } from "react-icons/hi2";

import { QuietButton } from "../../desktop/QuietButton";
import { useAdminAction } from "../../hooks/Admin/useAdminAction";
import { useShopLogo } from "../../hooks/useShopLogo";
import { usePageTitle } from "../../hooks/usePageTitle";
import { ConfirmSheet } from "../../mobile/ui/ConfirmSheet";
import { Footnote, RowInput, Switch } from "../../mobile/ui/Field";
import { Group, Meta, Row, Section } from "../../mobile/ui/Group";
import { LargeTitle } from "../../mobile/ui/Screen";
import { Segmented } from "../../mobile/ui/Segmented";
import { PrimaryButton, Sheet } from "../../mobile/ui/Sheet";
import { Tile } from "../../mobile/ui/Tile";
import {
  archivePlaceApi,
  getAdminPlacesApi,
  restorePlaceApi,
  savePlaceApi,
  type InvestPlace,
  type InvestPlaceInput,
} from "../../services/apiInvestPlaces";
import { InvestAccountTile } from "../../views/mobile/Invest/parts";
import { AdminScreen, Loading, LoadProblem, Panel } from "./AdminScreen";
import { LOGO_HINT } from "../../utils/logoFile";
import { LogoRows } from "./LogoRows";

// Брокери, біржі, гаманці й застосунки, які пропонує форма нового інвестиційного
// рахунку. Банки спільні для всього застосунку, вони в розділі «Банки».

const KINDS: { value: InvestPlace["kind"]; label: string; plural: string }[] = [
  { value: "exchange", label: "Біржа", plural: "Криптобіржі" },
  { value: "wallet", label: "Гаманець", plural: "Гаманці" },
  { value: "broker", label: "Брокер", plural: "Брокери" },
  { value: "bank", label: "Застосунок", plural: "Застосунки" },
];

const CURRENCIES: { value: InvestPlace["currency"]; label: string }[] = [
  { value: "UAH", label: "₴" },
  { value: "USD", label: "$" },
  { value: "EUR", label: "€" },
];

const EMPTY: InvestPlaceInput = { name: "", kind: "exchange", currency: "USD", track_cash: true, logo: "" };

export default function AdminPlaces() {
  usePageTitle("Біржі й брокери");
  const places = useQuery({ queryKey: ["admin", "invest-places"], queryFn: getAdminPlacesApi });
  const [editing, setEditing] = useState<InvestPlace | null>(null);
  const [open, setOpen] = useState(false);
  // Щоразу чиста форма, навіть для того самого запису.
  const [opening, setOpening] = useState(0);
  const shopLogo = useShopLogo();
  const restore = useAdminAction(restorePlaceApi, () => "Повернуто в список");

  if (places.isError && !places.data) return <LoadProblem onRetry={places.refetch} />;

  const show = (place: InvestPlace | null) => {
    setEditing(place);
    setOpening((n) => n + 1);
    setOpen(true);
  };
  const all = places.data ?? [];
  const archived = all.filter((p) => p.is_archived);

  return (
    <AdminScreen>
      <Panel>
        <LargeTitle
          title="Біржі й брокери"
          trailing={
            <QuietButton onClick={() => show(null)}>
              <HiPlus size={17} aria-hidden="true" />
              Додати
            </QuietButton>
          }
        />
        {places.isLoading && <Loading />}
        {KINDS.map((kind) => {
          const items = all.filter((p) => !p.is_archived && p.kind === kind.value);
          if (items.length === 0) return null;
          return (
            <Section key={kind.value} title={kind.plural}>
              <Group>
                {items.map((p) => (
                  <Row
                    key={p.id}
                    onClick={() => show(p)}
                    leading={<InvestAccountTile account={{ kind: p.kind, institution: p.name }} />}
                    title={p.name}
                    trailing={!p.logo && !shopLogo(p.name) && <Meta>без логотипа</Meta>}
                    chevron
                  />
                ))}
              </Group>
            </Section>
          );
        })}
        {archived.length > 0 && (
          <Section title="Архів">
            <Group>
              {archived.map((p) => (
                <Row
                  key={p.id}
                  leading={<InvestAccountTile account={{ kind: p.kind, institution: p.name }} />}
                  title={p.name}
                  trailing={
                    <QuietButton disabled={restore.isPending} aria-label={`Повернути «${p.name}»`} onClick={() => restore.mutate(p.id)}>
                      Повернути
                    </QuietButton>
                  }
                />
              ))}
            </Group>
          </Section>
        )}
      </Panel>
      {opening > 0 && <PlaceSheet key={opening} open={open} onOpenChange={setOpen} place={editing} />}
    </AdminScreen>
  );
}

function PlaceSheet({ open, onOpenChange, place }: { open: boolean; onOpenChange: (open: boolean) => void; place: InvestPlace | null }) {
  const [form, setForm] = useState<InvestPlaceInput>(
    place ? { name: place.name, kind: place.kind, currency: place.currency, track_cash: place.track_cash, logo: place.logo } : EMPTY,
  );
  const set = (change: Partial<InvestPlaceInput>) => setForm((f) => ({ ...f, ...change }));
  const [confirm, setConfirm] = useState(false);
  const ready = useShopLogo()(form.name);
  const save = useAdminAction(
    (input: InvestPlaceInput) => savePlaceApi(input, place?.id),
    () => (place ? "Збережено" : "Додано"),
  );
  const archive = useAdminAction(archivePlaceApi, () => "Прибрано в архів");
  const pending = save.isPending || archive.isPending;

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={place ? "Місце" : "Нове місце"}
      footer={
        <PrimaryButton
          type="button"
          disabled={!form.name.trim() || pending}
          onClick={() => save.mutate({ ...form, name: form.name.trim() }, { onSuccess: () => onOpenChange(false) })}
        >
          {place ? "Зберегти" : "Додати"}
        </PrimaryButton>
      }
    >
      <Segmented label="Що це" options={KINDS} value={form.kind} onChange={(kind) => set({ kind, track_cash: kind === "exchange" || kind === "broker" })} />
      <Section>
        <Group>
          <Row title="Назва" trailing={<RowInput aria-label="Назва" placeholder="Напр. OKX" value={form.name} onChange={(e) => set({ name: e.target.value })} />} />
          <Row title="Основна валюта" trailing={<Segmented label="Валюта" options={CURRENCIES} value={form.currency} onChange={(currency) => set({ currency })} />} />
          <LogoRows
            logo={form.logo}
            preview={form.logo ? <Tile logo={form.logo} size={30} /> : <InvestAccountTile account={{ kind: form.kind, institution: ready ? form.name : "" }} size={30} />}
            builtIn={!!ready}
            onChange={(logo) => set({ logo })}
          />
          <Row title="Спершу поповнення, потім купівля" trailing={<Switch label="Спершу поповнення, потім купівля" checked={form.track_cash} onChange={(track_cash) => set({ track_cash })} />} />
        </Group>
        <Footnote>{ready && !form.logo ? "Логотип узято з контрагента з такою назвою. " : ""}{LOGO_HINT} Побачать усі, хто веде інвестиції.</Footnote>
      </Section>
      {place && (
        <Group>
          <Row onClick={() => setConfirm(true)} disabled={pending} title={<span style={{ color: "var(--m-danger)" }}>Прибрати в архів</span>} />
        </Group>
      )}
      <ConfirmSheet
        open={confirm}
        onOpenChange={setConfirm}
        message={`Прибрати «${place?.name}» в архів? У нових рахунках його не пропонуватимемо, наявні лишаться з логотипом.`}
        actions={[
          {
            label: "Прибрати в архів",
            destructive: true,
            onSelect: () => place && archive.mutate(place.id, { onSuccess: () => onOpenChange(false) }),
          },
        ]}
      />
    </Sheet>
  );
}
