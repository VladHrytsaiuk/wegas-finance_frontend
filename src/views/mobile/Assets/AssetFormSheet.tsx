import { CURRENCY_CHOICES } from "../../../utils/currency";
import { useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { HiOutlineDocumentText, HiOutlinePhoto, HiXMark } from "react-icons/hi2";
import { addMonths, addYears, format } from "date-fns";
import styled from "styled-components";

import type { Asset } from "../../../types";
import {
  createAsset,
  type AssetOffer,
  deleteAssetDocument,
  deleteAssetPhoto,
  updateAsset,
  uploadAssetDocument,
  uploadAssetPhoto,
} from "../../../services/apiAssets";
import { getUsersApi } from "../../../services/apiUsers";
import { useUserRole } from "../../../hooks/useUserRole";
import { compressImage } from "../../../utils/compressor";
import { getUploadedFileUrl } from "../../../utils/helpers";
import { decimalInput, moneyInput, parseDecimal, parseMinor } from "../../../mobile/decimal";
import { Footnote, RowInput, Switch } from "../../../mobile/ui/Field";
import { ConfirmSheet } from "../../../mobile/ui/ConfirmSheet";
import { Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { Segmented } from "../../../mobile/ui/Segmented";
import { PrimaryButton, Sheet, SheetTextButton } from "../../../mobile/ui/Sheet";
import {
  ASSET_KEYS,
  ASSET_TYPES,
  assetPhotos,
  fromDateInput,
  isCar,
  isRealEstate,
  isThing,
  toDateInput,
} from "./assets";
import { Chip, WrapRow } from "../../../mobile/ui/Chips";
import { numberField } from "../../../mobile/numberField";

// Створення й зміна активу: тип, назва, ціна, дата покупки, гарантія й серійний
// номер (лише для речей), вартість зараз, поля авто чи нерухомості, примітка,
// фото й документи. Видалення — в меню «⋯» самого активу.


const TextArea = styled.textarea`
  width: 100%;
  min-height: 72px;
  padding: 12px 16px;
  border: none;
  border-radius: var(--m-radius-group);
  background: var(--m-surface);
  outline: none;
  resize: none;
  font: inherit;
  font-size: 16px;
  color: var(--m-label);
  box-sizing: border-box;

  &::placeholder {
    color: var(--m-placeholder);
  }
`;

const Thumbs = styled.div`
  display: flex;
  gap: 8px;
  overflow-x: auto;
`;

const Thumb = styled.div`
  position: relative;
  flex: 0 0 auto;
  width: 72px;
  height: 72px;
  border-radius: 12px;
  overflow: hidden;
  background: var(--m-fill);

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }

  button {
    position: absolute;
    top: 4px;
    right: 4px;
    display: grid;
    place-items: center;
    width: 22px;
    height: 22px;
    border: none;
    border-radius: 50%;
    background: rgba(0, 0, 0, 0.55);
    color: #fff;
    cursor: pointer;
  }
`;

const RemoveButton = styled.button`
  display: grid;
  place-items: center;
  padding: 4px;
  border: none;
  background: none;
  color: var(--m-danger);
  cursor: pointer;
`;

/** Необовʼязкова дата: порожнє поле показувало б сьогоднішній день. */
function DateRow({ title, value, onChange, suggest }: { title: string; value: string; onChange: (value: string) => void; suggest: Date }) {
  return (
    <Row
      title={title}
      trailing={
        value ? (
          <RowInput type="date" aria-label={title} value={value} onChange={(e) => onChange(e.target.value)} />
        ) : (
          <SheetTextButton type="button" aria-label={`Вказати: ${title}`} onClick={() => onChange(format(suggest, "yyyy-MM-dd"))}>
            Вказати
          </SheetTextButton>
        )
      }
    />
  );
}

function NumberRow({ title, label = title, value, onChange, decimal, placeholder = "0" }: { title: string; label?: string; value: string; onChange: (value: string) => void; decimal?: boolean; placeholder?: string }) {
  return (
    <Row
      title={title}
      trailing={
        <RowInput
          type="text"
          inputMode={decimal ? "decimal" : "numeric"}
          aria-label={label}
          placeholder={placeholder}
          {...numberField(value, onChange, decimal ? "decimal" : "whole")}
        />
      }
    />
  );
}

const count = (value?: number) => (value ? String(value) : "");

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  asset?: Asset;
  /** Новий актив із чека: назва, ціна й дата вже відомі. */
  offer?: AssetOffer;
}

/** Гарантія рахується від дня покупки; у чеку її строку немає. */
const WARRANTY = [
  [6, "6 місяців"],
  [12, "1 рік"],
  [24, "2 роки"],
  [36, "3 роки"],
  [60, "5 років"],
] as const;

export function AssetFormSheet({ open, onOpenChange, asset, offer }: Props) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const photoInput = useRef<HTMLInputElement>(null);
  const docInput = useRef<HTMLInputElement>(null);

  const [type, setType] = useState(asset?.type || offer?.type || "electronics");
  const [name, setName] = useState(asset?.name ?? offer?.name ?? "");
  const [serial, setSerial] = useState(asset?.serial_number ?? "");
  const [price, setPrice] = useState(asset || offer ? moneyInput((asset ?? offer)!.price) : "");
  const [currency, setCurrency] = useState(asset?.currency || offer?.currency || "UAH");
  const [purchaseDate, setPurchaseDate] = useState(
    asset ? toDateInput(asset.purchase_date) : format(offer?.date ?? new Date(), "yyyy-MM-dd"),
  );
  const [pickingWarranty, setPickingWarranty] = useState(false);
  const [warrantyEnd, setWarrantyEnd] = useState(toDateInput(asset?.warranty_end));
  const [note, setNote] = useState(asset?.note ?? "");
  const [vin, setVin] = useState(asset?.vin_code ?? "");
  const [mileage, setMileage] = useState(asset?.mileage ? String(asset.mileage) : "");
  const [insurance, setInsurance] = useState(toDateInput(asset?.insurance_expiry));
  const [service, setService] = useState(toDateInput(asset?.last_service_date));
  const [serviceMileage, setServiceMileage] = useState(count(asset?.last_service_mileage));
  const [serviceKm, setServiceKm] = useState(count(asset?.service_interval_km));
  const [serviceMonths, setServiceMonths] = useState(count(asset?.service_interval_months));
  const [market, setMarket] = useState(asset?.current_price ? moneyInput(asset.current_price) : "");
  const [life, setLife] = useState(
    asset?.estimated_life ? decimalInput(Math.round((asset.estimated_life / 12) * 100) / 100) : "",
  );
  const [forSale, setForSale] = useState(!!asset?.for_sale);
  const [ownerId, setOwnerId] = useState(asset?.user_id ?? "");
  const [pickingOwner, setPickingOwner] = useState(false);
  const [address, setAddress] = useState(asset?.address ?? "");
  const [area, setArea] = useState(asset?.area ? decimalInput(asset.area) : "");
  const [cadastral, setCadastral] = useState(asset?.cadastral_num ?? "");

  const [photos, setPhotos] = useState<File[]>([]);
  const [removedPhotos, setRemovedPhotos] = useState<string[]>([]);
  const [docs, setDocs] = useState<File[]>([]);
  const [removedDocs, setRemovedDocs] = useState<string[]>([]);
  const [compressing, setCompressing] = useState(false);
  const [saving, setSaving] = useState(false);

  const existingPhotos = (asset ? assetPhotos(asset) : []).filter(
    (p) => !removedPhotos.includes(p.path),
  );
  const existingDocs = (asset?.documents ?? []).filter((d) => !removedDocs.includes(d.id));
  const newPhotoUrls = useMemo(() => photos.map((f) => URL.createObjectURL(f)), [photos]);

  const { user, role } = useUserRole();
  const { data: members = [] } = useQuery({ queryKey: ["users"], queryFn: getUsersApi });
  const owner = members.find((m) => m.id === (ownerId || user?.id));
  const canChooseOwner = role !== "child" && members.length > 1;
  const wears = !isRealEstate(type);

  const priceNumber = parseDecimal(price);
  const valid =
    name.trim() &&
    price.trim() !== "" &&
    Number.isFinite(priceNumber) &&
    priceNumber >= 0 &&
    !!purchaseDate &&
    !compressing &&
    !saving;

  const pickPhotos = async (files: File[]) => {
    const images = files.filter((f) => f.type.startsWith("image/"));
    if (!images.length) return;
    setCompressing(true);
    try {
      const compressed = await Promise.all(images.map((f) => compressImage(f)));
      setPhotos((prev) => [...prev, ...compressed]);
    } catch {
      toast.error("Не вдалося обробити фото");
    } finally {
      setCompressing(false);
    }
  };

  const save = async () => {
    if (!valid) return;
    setSaving(true);
    try {
      const body: Partial<Asset> = {
        name: name.trim(),
        type,
        price: Math.round(priceNumber * 100),
        currency,
        purchase_date: fromDateInput(purchaseDate),
        note: note.trim(),
        current_price: parseMinor(market),
        // Строк зберігається в місяцях: 1,5 року — це 18.
        estimated_life: wears && life ? Math.round((parseDecimal(life) || 0) * 12) : 0,
        for_sale: forSale,
        ...(offer ? { purchase_transaction_id: offer.transaction_id } : {}),
        ...(ownerId ? { user_id: ownerId } : {}),
        serial_number: isThing(type) ? serial.trim() : "",
        warranty_end: isThing(type) ? fromDateInput(warrantyEnd) : 0,
        ...(isCar(type)
          ? {
              vin_code: vin.trim(),
              mileage: mileage ? Math.round(parseDecimal(mileage)) : 0,
              insurance_expiry: fromDateInput(insurance),
              last_service_date: fromDateInput(service),
              last_service_mileage: Number(serviceMileage) || 0,
              service_interval_km: Number(serviceKm) || 0,
              service_interval_months: Number(serviceMonths) || 0,
            }
          : {}),
        ...(isRealEstate(type)
          ? { address: address.trim(), area: area ? parseDecimal(area) : 0, cadastral_num: cadastral.trim() }
          : {}),
      };
      let id = asset?.id;
      if (asset) {
        // Поля, яких форма не показує, лишаються як були.
        await updateAsset(asset.id, { ...asset, ...body });
      } else {
        id = (await createAsset(body))?.id;
      }
      if (id) {
        await Promise.all(removedPhotos.map((path) => deleteAssetPhoto(id!, path)));
        await Promise.all(photos.map((file) => uploadAssetPhoto({ id: id!, file })));
        await Promise.all(removedDocs.map((docId) => deleteAssetDocument(id!, docId)));
        await Promise.all(docs.map((file) => uploadAssetDocument({ id: id!, file })));
      }
      await Promise.all(ASSET_KEYS.map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
      if (offer) {
        await queryClient.invalidateQueries({ queryKey: ["asset-offers"] });
        toast.success("Додано в активи");
      }
      onOpenChange(false);
      if (!asset && !offer && id) navigate(`/assets/${id}`);
    } catch {
      toast.error("Не вдалося зберегти актив");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={asset ? "Змінити актив" : "Новий актив"}
      footer={
        <PrimaryButton type="button" disabled={!valid} onClick={save}>
          {asset ? "Зберегти" : "Додати"}
        </PrimaryButton>
      }
    >
      <Section caption="Тип">
        <WrapRow role="group" aria-label="Тип активу">
          {ASSET_TYPES.map(({ value, label }) => (
            <Chip
              key={value}
              type="button"
              $active={type === value}
              aria-pressed={type === value}
              onClick={() => setType(value)}
            >
              {label}
            </Chip>
          ))}
          {/* У книжок свій розділ: читачі, полиці, кому дали. */}
          {!asset && !offer && (
            <Chip type="button" $active={false} onClick={() => navigate("/assets/books?new=1")}>
              Книга
            </Chip>
          )}
        </WrapRow>
      </Section>

      <Group>
        <Row
          title={
            <RowInput
              $align="left"
              type="text"
              aria-label="Назва активу"
              placeholder="Назва"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus={!asset && !offer}
            />
          }
        />
        {isThing(type) && (
          <Row
            title="Серійний номер"
            trailing={
              <RowInput
                type="text"
                aria-label="Серійний номер"
                placeholder="S/N"
                value={serial}
                onChange={(e) => setSerial(e.target.value)}
              />
            }
          />
        )}
      </Group>

      <Group>
        <Row
          title="Ціна покупки"
          trailing={
            <RowInput
              type="text"
              inputMode="decimal"
              aria-label="Ціна"
              placeholder="0,00"
              {...numberField(price, setPrice)}
            />
          }
        />
        <Row
          title="Дата покупки"
          trailing={
            <RowInput
              type="date"
              aria-label="Дата покупки"
              value={purchaseDate}
              onChange={(e) => setPurchaseDate(e.target.value)}
            />
          }
        />
        {isThing(type) && (
          <Row
            title="Гарантія до"
            trailing={
              warrantyEnd ? (
                <RowInput
                  type="date"
                  aria-label="Гарантія до"
                  value={warrantyEnd}
                  onChange={(e) => setWarrantyEnd(e.target.value)}
                />
              ) : (
                // Порожнє поле дати показує сьогоднішній день — ніби гарантія вже скінчилась.
                <SheetTextButton
                  type="button"
                  aria-label="Додати гарантію"
                  onClick={() => setPickingWarranty(true)}
                >
                  Додати
                </SheetTextButton>
              )
            }
          />
        )}
      </Group>
      <Segmented
        label="Валюта"
        value={currency}
        onChange={setCurrency}
        options={CURRENCY_CHOICES}
      />

      {!asset?.is_sold && (
        <Section caption="Вартість зараз">
          <Group>
            <NumberRow title="Ваша оцінка" label="Ринкова вартість" decimal placeholder="Не вказано" value={market} onChange={setMarket} />
            {wears && (
              <NumberRow title="Строк служби, років" decimal placeholder="Не вказано" value={life} onChange={setLife} />
            )}
            <Row title="Можна продати" trailing={<Switch label="Можна продати" checked={forSale} onChange={setForSale} />} />
          </Group>
          <Footnote>
            {wears
              ? "Без оцінки вартість рахується сама: ціна покупки рівномірно меншає протягом строку служби."
              : "Без оцінки показуємо ціну покупки."}
          </Footnote>
        </Section>
      )}

      {canChooseOwner && (
        <Group>
          <Row onClick={() => setPickingOwner(true)} title="Власник" trailing={<Meta>{owner?.name ?? "Обрати"}</Meta>} chevron />
        </Group>
      )}

      {isCar(type) && (
        <Section caption="Транспорт">
          <Group>
            <NumberRow title="Пробіг, км" label="Пробіг" value={mileage} onChange={setMileage} />
            <Row
              title="VIN-код"
              trailing={
                <RowInput
                  type="text"
                  aria-label="VIN-код"
                  value={vin}
                  onChange={(e) => setVin(e.target.value)}
                />
              }
            />
            <DateRow title="Страховка до" value={insurance} onChange={setInsurance} suggest={addYears(new Date(), 1)} />
          </Group>
        </Section>
      )}

      {isCar(type) && (
        <Section caption="Планове ТО">
          <Group>
            <DateRow title="Останнє ТО" value={service} onChange={setService} suggest={new Date()} />
            <NumberRow title="Пробіг на ТО, км" label="Пробіг на останньому ТО" value={serviceMileage} onChange={setServiceMileage} />
            <NumberRow title="Наступне через, км" label="Наступне ТО через, км" placeholder="напр. 10 000" value={serviceKm} onChange={setServiceKm} />
            <NumberRow title="Або через, місяців" label="Наступне ТО через, місяців" placeholder="напр. 12" value={serviceMonths} onChange={setServiceMonths} />
          </Group>
          <Footnote>
            {serviceKm && !serviceMileage
              ? "Щоб рахувати за пробігом, вкажіть пробіг на останньому ТО."
              : serviceMonths && !service
                ? "Щоб рахувати за часом, вкажіть дату останнього ТО."
                : "Нагадаємо за датою або за пробігом: що настане раніше."}
          </Footnote>
        </Section>
      )}

      {isRealEstate(type) && (
        <Section caption="Нерухомість">
          <Group>
            <Row
              title="Адреса"
              trailing={
                <RowInput
                  type="text"
                  aria-label="Адреса"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              }
            />
            <Row
              title="Площа, м²"
              trailing={
                <RowInput
                  type="text"
                  inputMode="decimal"
                  aria-label="Площа"
                  {...numberField(area, setArea)}
                />
              }
            />
            <Row
              title="Кадастровий №"
              trailing={
                <RowInput
                  type="text"
                  aria-label="Кадастровий номер"
                  value={cadastral}
                  onChange={(e) => setCadastral(e.target.value)}
                />
              }
            />
          </Group>
        </Section>
      )}

      <TextArea
        aria-label="Примітка"
        placeholder="Примітка"
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />

      {(existingPhotos.length > 0 || newPhotoUrls.length > 0) && (
        <Thumbs>
          {existingPhotos.map((p) => (
            <Thumb key={p.path}>
              <img src={getUploadedFileUrl(p.path)} alt="" />
              <button
                type="button"
                aria-label="Прибрати фото"
                onClick={() => setRemovedPhotos((prev) => [...prev, p.path])}
              >
                <HiXMark size={14} />
              </button>
            </Thumb>
          ))}
          {newPhotoUrls.map((url, index) => (
            <Thumb key={url}>
              <img src={url} alt="" />
              <button
                type="button"
                aria-label="Прибрати фото"
                onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== index))}
              >
                <HiXMark size={14} />
              </button>
            </Thumb>
          ))}
        </Thumbs>
      )}
      <Group>
        <Row
          onClick={() => photoInput.current?.click()}
          leading={<HiOutlinePhoto size={22} color="var(--m-accent)" />}
          title={compressing ? "Обробка фото…" : "Додати фото"}
        />
        {existingDocs.map((doc) => (
          <Row
            key={doc.id}
            leading={<HiOutlineDocumentText size={22} color="var(--m-label-2)" />}
            title={doc.name}
            trailing={
              <RemoveButton
                type="button"
                aria-label={`Прибрати документ ${doc.name}`}
                onClick={() => setRemovedDocs((prev) => [...prev, doc.id])}
              >
                <HiXMark size={18} />
              </RemoveButton>
            }
          />
        ))}
        {docs.map((file, index) => (
          <Row
            key={`${file.name}-${index}`}
            leading={<HiOutlineDocumentText size={22} color="var(--m-label-2)" />}
            title={file.name}
            trailing={
              <RemoveButton
                type="button"
                aria-label={`Прибрати документ ${file.name}`}
                onClick={() => setDocs((prev) => prev.filter((_, i) => i !== index))}
              >
                <HiXMark size={18} />
              </RemoveButton>
            }
          />
        ))}
        <Row
          onClick={() => docInput.current?.click()}
          leading={<HiOutlineDocumentText size={22} color="var(--m-accent)" />}
          title="Додати документ"
          trailing={<Meta>PDF, DOC</Meta>}
        />
      </Group>
      <input
        ref={photoInput}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          e.target.value = "";
          void pickPhotos(files);
        }}
      />
      <input
        ref={docInput}
        type="file"
        accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        multiple
        hidden
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          e.target.value = "";
          setDocs((prev) => [...prev, ...files]);
        }}
      />

      <ConfirmSheet
        open={pickingWarranty}
        onOpenChange={setPickingWarranty}
        message="Скільки діє гарантія від дня покупки"
        actions={WARRANTY.map(([months, label]) => ({
          label,
          onSelect: () => setWarrantyEnd(format(addMonths(purchaseDate ? fromDateInput(purchaseDate) : new Date(), months), "yyyy-MM-dd")),
        }))}
      />
      <ConfirmSheet
        open={pickingOwner}
        onOpenChange={setPickingOwner}
        message="Чий це актив"
        actions={members.map((m) => ({ label: m.id === owner?.id ? `✓ ${m.name}` : m.name, onSelect: () => setOwnerId(m.id) }))}
      />
    </Sheet>
  );
}
