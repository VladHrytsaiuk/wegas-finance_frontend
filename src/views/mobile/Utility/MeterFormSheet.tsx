import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import styled from "styled-components";

import type { UtilityMeter } from "../../../types";
import { getAssets } from "../../../services/apiAssets";
import {
  createCounterpartyApi,
  getCounterpartiesApi,
} from "../../../services/apiCounterparties";
import { useUtilityMeters } from "../../../hooks/Utility/useUtility";
import { decimalInput, parseDecimal } from "../../../mobile/decimal";
import { Footnote, RowInput, Switch } from "../../../mobile/ui/Field";
import { Group, Row, Section } from "../../../mobile/ui/Group";
import { ConfirmSheet } from "../../../mobile/ui/ConfirmSheet";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { AssetPicker, type NewAssetDraft } from "../AddSheet/AssetPicker";
import {
  CounterpartyPicker,
  type NewCounterparty,
} from "../AddSheet/CounterpartyPicker";
import { isFlatFee, SERVICE_TYPES, serviceType, unitLabel } from "./utility";
import { Chip, WrapRow } from "../../../mobile/ui/Chips";
import { numberField } from "../../../mobile/numberField";

// Створення й зміна лічильника: усі поля старої CreateMeterModal — назва, тип
// (одиниця підставляється), одиниця, тариф, номер рахунку, нерухомість (або
// нова) і обов'язковий постачальник.

const Value = styled.span`
  display: block;
  max-width: 46vw;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 17px;
  color: var(--m-label-2);
`;

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  meter?: UtilityMeter;
  /** Скільки в лічильника показників: з показниками його видалити не можна. */
  readingsCount?: number;
  onDeleted?: () => void;
}

export function MeterFormSheet({
  open,
  onOpenChange,
  meter,
  readingsCount = 0,
  onDeleted,
}: Props) {
  const { create, update, remove } = useUtilityMeters();
  const [name, setName] = useState(meter?.name ?? "");
  const [type, setType] = useState(meter?.type ?? "electricity");
  const [unit, setUnit] = useState(meter ? unitLabel(meter.unit) : "кВт·год");
  const [tariff, setTariff] = useState(meter ? decimalInput(meter.tariff) : "");
  const [twoZone, setTwoZone] = useState(!!meter?.two_zone);
  const [night, setNight] = useState(meter?.two_zone ? decimalInput(meter.tariff_night ?? 0) : "");
  const [fee, setFee] = useState(meter?.fixed_fee ? decimalInput(meter.fixed_fee / 100) : "");
  const [subsidy, setSubsidy] = useState(meter?.subsidy ? decimalInput(meter.subsidy / 100) : "");
  const [account, setAccount] = useState(meter?.personal_account ?? "");
  const [assetId, setAssetId] = useState(meter?.asset_id ?? "");
  const [newAsset, setNewAsset] = useState<NewAssetDraft | null>(null);
  const [providerId, setProviderId] = useState(meter?.counterparty_id ?? "");
  const [picker, setPicker] = useState<"asset" | "provider" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saving, setSaving] = useState(false);
  const [creatingProvider, setCreatingProvider] = useState(false);

  const { data: assets = [] } = useQuery({
    queryKey: ["assets"],
    queryFn: getAssets,
  });
  const { data: counterparties = [], refetch } = useQuery({
    queryKey: ["counterparties"],
    queryFn: getCounterpartiesApi,
  });

  const tariffNumber = parseDecimal(tariff);
  const zones = twoZone && type === "electricity";
  const flat = isFlatFee(type);
  const nightNumber = zones ? parseDecimal(night) : 0;
  const minor = (text: string) => (text.trim() === "" ? 0 : Math.round(parseDecimal(text) * 100));
  const feeMinor = flat ? 0 : minor(fee);
  const subsidyMinor = minor(subsidy);
  // Кнопка каже, чого бракує, а не просто сіріє.
  const saveLabel = !name.trim()
    ? "Введіть назву"
    : tariff.trim() === ""
      ? "Введіть тариф"
      : zones && !(nightNumber > 0)
        ? "Введіть нічний тариф"
      : !providerId
        ? "Оберіть постачальника"
        : meter
          ? "Зберегти"
          : "Додати";
  const valid =
    name.trim() &&
    unit.trim() &&
    providerId &&
    tariff.trim() !== "" &&
    Number.isFinite(tariffNumber) &&
    tariffNumber >= 0 &&
    (!zones || nightNumber > 0) &&
    feeMinor >= 0 &&
    subsidyMinor >= 0;

  const assetName = newAsset
    ? `Новий: ${newAsset.name}`
    : assets.find((a) => a.id === assetId)?.name;
  const provider = counterparties.find((c) => c.id === providerId);

  const chooseType = (value: string) => {
    setType(value);
    // Як у старій формі: одиниця підставляється за типом.
    setUnit(serviceType(value).unit);
  };

  const save = () => {
    if (!valid || saving) return;
    setSaving(true);
    const payload = {
      name: name.trim(),
      type,
      unit: unit.trim(),
      tariff: tariffNumber,
      two_zone: zones,
      tariff_night: nightNumber,
      fixed_fee: feeMinor,
      subsidy: subsidyMinor,
      personal_account: account.trim(),
      currency: "UAH",
      asset_id: newAsset ? null : assetId || null,
      new_asset: newAsset
        ? {
            name: newAsset.name,
            type: newAsset.type,
            serial_number: "",
            warranty_end: newAsset.warranty_end ?? 0,
            note: "",
          }
        : null,
      counterparty_id: providerId,
    };
    const options = {
      onSuccess: () => {
        setSaving(false);
        onOpenChange(false);
      },
      onError: () => setSaving(false),
    };
    if (meter) update({ id: meter.id, data: payload }, options);
    else create(payload, options);
  };

  const createProvider = async (data: NewCounterparty) => {
    setCreatingProvider(true);
    try {
      const created = await createCounterpartyApi(data);
      await refetch();
      if (created?.id) setProviderId(created.id);
      setPicker(null);
    } catch {
      toast.error("Не вдалося створити постачальника");
    } finally {
      setCreatingProvider(false);
    }
  };

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={meter ? "Лічильник" : "Нова послуга"}
      footer={
        <PrimaryButton type="button" disabled={!valid || saving} onClick={save}>
          {saveLabel}
        </PrimaryButton>
      }
    >
      <Group>
        <Row
          title={
            <RowInput
              $align="left"
              type="text"
              aria-label="Назва послуги"
              placeholder="Напр. Світло (квартира)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus={!meter}
            />
          }
        />
      </Group>

      <Section caption="Тип послуги">
        <WrapRow role="group" aria-label="Тип послуги">
          {SERVICE_TYPES.map(({ value, label, Icon }) => (
            <Chip
              key={value}
              type="button"
              $active={type === value}
              
              aria-pressed={type === value}
              onClick={() => chooseType(value)}
            >
              <Icon size={18} aria-hidden="true" />
              {label}
            </Chip>
          ))}
        </WrapRow>
      </Section>

      <Group>
        <Row
          title="Одиниця"
          trailing={
            <RowInput
              type="text"
              aria-label="Одиниця виміру"
              placeholder="kW, m3"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
            />
          }
        />
        {type === "electricity" && (
          <Row
            title="День і ніч окремо"
            trailing={
              <Switch
                label="День і ніч окремо"
                checked={twoZone}
                onChange={(on) => {
                  setTwoZone(on);
                  // Нічний тариф для населення — половина денного; його можна змінити.
                  if (on && !night && tariffNumber > 0) setNight(decimalInput(Math.round(tariffNumber * 5000) / 10000));
                }}
              />
            }
          />
        )}
        <Row
          title={zones ? "Тариф вдень, ₴" : "Тариф, ₴ за од."}
          trailing={
            <RowInput
              type="text"
              inputMode="decimal"
              aria-label="Тариф"
              placeholder="0,00"
              {...numberField(tariff, setTariff)}
            />
          }
        />
        {zones && (
          <Row
            title="Тариф уночі, ₴"
            trailing={<RowInput type="text" inputMode="decimal" aria-label="Тариф уночі" placeholder="0,00" {...numberField(night, setNight)} />}
          />
        )}
        <Row
          title="Номер рахунку"
          trailing={
            <RowInput
              type="text"
              aria-label="Номер рахунку"
              placeholder="З квитанції"
              value={account}
              onChange={(e) => setAccount(e.target.value)}
            />
          }
        />
      </Group>

      <Section caption="Щомісяця">
        <Group>
          {!flat && (
            <Row
              title="Доставка, ₴"
              trailing={<RowInput type="text" inputMode="decimal" aria-label="Доставка за місяць" placeholder="немає" {...numberField(fee, setFee)} />}
            />
          )}
          <Row
            title="Субсидія, ₴"
            trailing={<RowInput type="text" inputMode="decimal" aria-label="Субсидія за місяць" placeholder="немає" {...numberField(subsidy, setSubsidy)} />}
          />
        </Group>
        <Footnote>{flat ? "Субсидію віднімемо від суми місяця." : "Доставку чи абонплату додамо до нарахування, субсидію віднімемо."}</Footnote>
      </Section>

      <Group>
        <Row
          title="Нерухомість / авто"
          trailing={<Value>{assetName ?? "Не вказано"}</Value>}
          chevron
          onClick={() => setPicker("asset")}
        />
        <Row
          title="Постачальник"
          trailing={<Value>{provider?.name ?? "Вибрати"}</Value>}
          chevron
          onClick={() => setPicker("provider")}
        />
      </Group>
      {!providerId && <Footnote style={{ marginTop: -12 }}>Постачальник обов'язковий: на нього рахується борг.</Footnote>}

      {meter && (
        <Group>
          <Row
            title={
              <span style={{ color: readingsCount ? "var(--m-label-3)" : "var(--m-danger)" }}>
                Видалити лічильник
              </span>
            }
            subtitle={
              readingsCount > 0
                ? "Є показники — видалити не можна"
                : undefined
            }
            onClick={readingsCount > 0 ? undefined : () => setConfirmDelete(true)}
          />
        </Group>
      )}

      <AssetPicker
        open={picker === "asset"}
        onOpenChange={(next) => !next && setPicker(null)}
        assetId={assetId}
        newAsset={newAsset}
        canCreate
        simple
        operationDate={Date.now()}
        onChange={(id, created) => {
          setAssetId(id);
          setNewAsset(created);
        }}
      />
      <CounterpartyPicker
        open={picker === "provider"}
        onOpenChange={(next) => !next && setPicker(null)}
        title="Постачальник"
        counterparties={counterparties.filter((c) => !c.is_archived)}
        usage={new Map()}
        typeOrder={["other", "shop", "person"]}
        firstCategory="комунал"
        value={providerId}
        onSelect={setProviderId}
        onCreate={createProvider}
        isCreating={creatingProvider}
      />
      <ConfirmSheet
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        message={`Видалити лічильник «${meter?.name}»?`}
        actions={[
          {
            label: "Видалити лічильник",
            destructive: true,
            onSelect: () =>
              meter &&
              remove(meter.id, {
                onSuccess: () => {
                  onOpenChange(false);
                  onDeleted?.();
                },
              }),
          },
        ]}
      />
    </Sheet>
  );
}
