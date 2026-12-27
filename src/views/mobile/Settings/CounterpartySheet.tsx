import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { HiCheck } from "react-icons/hi2";

import type { Counterparty, CounterpartyCategory } from "../../../types";
import { useCounterpartyData } from "../../../hooks/Counterparties/useCounterpartyData";
import { useDebounce } from "../../../hooks/useDebounce";
import { useUserRole } from "../../../hooks/useUserRole";
import { forgetNameApi, getBankNamesApi, rememberNamesApi } from "../../../services/apiCounterpartyNames";
import { NO_NAMES, offerNames, refreshNames } from "../../../mobile/bankNames";
import { brandLogo } from "../../../mobile/brandLogo";
import { CounterpartyTile } from "../../../mobile/counterpartyTile";
import { AppearancePicker } from "../../../mobile/ui/AppearancePicker";
import { BankNames } from "../../../mobile/ui/BankNames";
import { ConfirmSheet } from "../../../mobile/ui/ConfirmSheet";
import { Footnote, RowInput } from "../../../mobile/ui/Field";
import { Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { Segmented } from "../../../mobile/ui/Segmented";
import { PrimaryButton, Sheet, SheetTextButton } from "../../../mobile/ui/Sheet";
import { LOGO_ACCEPT, LOGO_HINT, logoErrorText, readLogo } from "../../../utils/logoFile";
import { Tile } from "../../../mobile/ui/Tile";
import { CP_KINDS, type CpKind } from "./catalog";
import { errorText } from "./family";

// Контрагент: тип, назва, іконка або логотип, категорія; видалення.
// Колір контрагента задає його категорія — власного кольору в записі немає.

const DEFAULT_ICON: Record<CpKind, string> = { shop: "HiBuildingStorefront", person: "HiUser", other: "HiGlobeAlt" };
const MAX_LOGO_BYTES = 20 * 1024;
/** Так само, як у бекенді: борг менше 10 копійок не рахується. */
const hasDebt = (cp?: Counterparty) => !!cp?.balances?.some((b) => Math.abs(b.balance) > 10);

interface CounterpartySheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  counterparty?: Counterparty;
  categories: CounterpartyCategory[];
  defaultType: CpKind;
  /** Збережено: у якій категорії шукати запис. */
  onSaved?: (categoryId: string) => void;
}

export function CounterpartySheet({ open, onOpenChange, counterparty, categories, defaultType, onSaved }: CounterpartySheetProps) {
  const navigate = useNavigate();
  const { actions } = useCounterpartyData();
  const fileInput = useRef<HTMLInputElement>(null);
  const editing = !!counterparty;
  const [type, setType] = useState<CpKind>((counterparty?.type as CpKind) ?? defaultType);
  const [name, setName] = useState(counterparty?.name ?? "");
  const [icon, setIcon] = useState(counterparty?.icon || DEFAULT_ICON[(counterparty?.type as CpKind) ?? defaultType]);
  // null: у новому записі логотип ще не чіпали, тож відомий бренд підставляємо за назвою.
  const [chosenLogo, setLogo] = useState<string | null>(counterparty ? (counterparty.logo ?? "") : null);
  const ready = brandLogo(name);
  const logo = chosenLogo ?? ready ?? "";
  // Запис посилається на файл, якого немає: поводимось, ніби логотипа ще не додали.
  const [missing, setMissing] = useState("");
  const hasLogo = !!logo && missing !== logo;
  const [categoryId, setCategoryId] = useState(counterparty?.category_id ?? "");
  const [appearance, setAppearance] = useState(false);
  const [pickCategory, setPickCategory] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [debtNote, setDebtNote] = useState(false);
  const queryClient = useQueryClient();
  const { role } = useUserRole();
  const [names, setNames] = useState(NO_NAMES);
  const [savingNames, setSavingNames] = useState(false);
  const typed = useDebounce(name.trim(), 400);
  // Старий сервер цього не вміє: тоді просто немає списку.
  const { data: known } = useQuery({
    queryKey: ["counterparty-names", counterparty?.id ?? "", typed],
    queryFn: () => getBankNamesApi(counterparty?.id ?? "", typed),
    enabled: open && role !== "child",
    retry: false,
    placeholderData: (previous) => previous,
  });

  const options = categories.filter((c) => c.type === type);
  const category = categories.find((c) => c.id === categoryId);
  const isPerson = type === "person";
  const pending = actions.createCp.isPending || actions.updateCp.isPending || savingNames;

  const changeType = (next: CpKind) => {
    if (next === type) return;
    setType(next);
    // Категорія іншого типу не підходить; іконка за замовчуванням — лише для нового.
    if (category && category.type !== next) setCategoryId("");
    if (!editing) setIcon(DEFAULT_ICON[next]);
    if (next === "person") setLogo("");
  };

  const pickLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    readLogo(file, MAX_LOGO_BYTES).then(setLogo, (error) => toast.error(logoErrorText(error)));
  };

  const save = () => {
    const data = {
      ...(counterparty ?? {}),
      name: name.trim(),
      type,
      icon: isPerson ? "HiUser" : icon,
      logo: isPerson ? "" : logo,
      category_id: categoryId || null,
    };
    const opts = {
      onSuccess: async (saved: Counterparty) => {
        if (known) await saveNames(saved?.id ?? counterparty?.id);
        if (categoryId) onSaved?.(categoryId);
        onOpenChange(false);
      },
    };
    if (!counterparty) return actions.createCp.mutate(data, opts);
    // Лише назви банку: самого контрагента не чіпаємо, щоб він не відвʼязався від довідника.
    const untouched =
      data.name === counterparty.name && type === counterparty.type && data.icon === counterparty.icon &&
      data.logo === (counterparty.logo ?? "") && data.category_id === (counterparty.category_id || null);
    if (untouched && known && (names.added.length || names.removed.length)) void opts.onSuccess(counterparty);
    else actions.updateCp.mutate({ ...data, id: counterparty.id }, opts);
  };

  const saveNames = async (id?: string) => {
    if (!id) return;
    setSavingNames(true);
    try {
      for (const gone of names.removed) await forgetNameApi(gone);
      // Без нових назв теж питаємо: операції могли чекати саме на цю назву контрагента.
      offerNames(queryClient, await rememberNamesApi(id, names.added), name.trim(), true);
    } catch (error) {
      refreshNames(queryClient);
      toast.error(errorText(error, "Не вдалося зберегти назви"));
    } finally {
      setSavingNames(false);
    }
  };

  const remove = () => {
    if (!counterparty) return;
    if (hasDebt(counterparty)) return setDebtNote(true);
    setConfirmDelete(true);
  };

  const preview = { logo: isPerson ? "" : logo, icon: isPerson ? "HiUser" : icon, type };

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? "Контрагент" : "Новий контрагент"}
      footer={
        <PrimaryButton type="button" disabled={!name.trim() || pending} onClick={save}>
          {editing ? "Зберегти" : "Додати"}
        </PrimaryButton>
      }
    >
      <Segmented label="Тип контрагента" options={CP_KINDS} value={type} onChange={changeType} />

      <Section>
        <Group>
          <Row
            title="Назва"
            trailing={<RowInput aria-label="Назва контрагента" value={name} onChange={(e) => setName(e.target.value)} />}
          />
          {isPerson ? (
            <Row leading={<CounterpartyTile cp={preview} category={category} />} title="Іконка" trailing={<Meta>Фіксована</Meta>} />
          ) : (
            <>
              <Row
                onClick={hasLogo ? undefined : () => setAppearance(true)}
                leading={<CounterpartyTile cp={preview} category={category} onLogoError={() => setMissing(logo)} />}
                title="Іконка"
                trailing={hasLogo ? <Meta>Замінена логотипом</Meta> : undefined}
                chevron={!hasLogo}
              />
              <Row
                onClick={hasLogo ? () => setLogo("") : () => fileInput.current?.click()}
                title="Логотип"
                trailing={<Meta>{hasLogo ? "Прибрати" : logo ? "Файлу немає, завантажити" : "Завантажити"}</Meta>}
              />
              {!hasLogo && ready && (
                <Row onClick={() => setLogo(ready)} leading={<Tile logo={ready} size={30} />} title="Є готовий логотип" trailing={<Meta>Поставити</Meta>} />
              )}
            </>
          )}
          <Row
            onClick={() => setPickCategory(true)}
            title="Категорія"
            trailing={<Meta>{category?.name ?? "Без категорії"}</Meta>}
            chevron
          />
        </Group>
        {!isPerson && <Footnote>{`Логотип замінює іконку. ${LOGO_HINT}`}</Footnote>}
      </Section>
      <input ref={fileInput} type="file" accept={LOGO_ACCEPT} hidden onChange={pickLogo} />

      {known && (
        <BankNames
          saved={known.names}
          unknown={known.unknown}
          draft={names}
          onChange={setNames}
          hint="Операції з цими назвами самі отримають цього контрагента. Номер каси й порядок слів не важливі."
        />
      )}

      {editing && (
        <Section>
          <Group>
            <Row onClick={remove} title={<span style={{ color: "var(--m-danger)" }}>Видалити контрагента</span>} />
          </Group>
        </Section>
      )}

      <AppearancePicker
        hideColor
        open={appearance}
        onOpenChange={setAppearance}
        color={category?.color ?? "#64748b"}
        icon={icon}
        onChange={(v) => setIcon(v.icon)}
      />

      <Sheet
        nested
        open={pickCategory}
        onOpenChange={setPickCategory}
        title="Категорія"
        hideCancel
        trailing={
          <SheetTextButton type="button" $bold onClick={() => setPickCategory(false)}>
            Готово
          </SheetTextButton>
        }
      >
        <Group>
          <Row
            onClick={() => {
              setCategoryId("");
              setPickCategory(false);
            }}
            title="Без категорії"
            trailing={!categoryId ? <HiCheck size={20} color="var(--m-accent)" aria-label="Обрано" /> : undefined}
          />
          {options.map((c) => (
            <Row
              key={c.id}
              onClick={() => {
                setCategoryId(c.id);
                setPickCategory(false);
              }}
              leading={<Tile iconName={c.icon} color={c.color} size={30} />}
              title={c.name}
              trailing={categoryId === c.id ? <HiCheck size={20} color="var(--m-accent)" aria-label="Обрано" /> : undefined}
            />
          ))}
        </Group>
        {options.length === 0 && <Footnote>Для цього типу категорій ще немає. Створіть її через «+» на екрані «Контрагенти».</Footnote>}
      </Sheet>

      <ConfirmSheet
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        message={`Видалити «${counterparty?.name}»?`}
        actions={[
          {
            label: "Видалити",
            destructive: true,
            onSelect: () => counterparty && actions.deleteCp.mutate(counterparty.id, { onSuccess: () => onOpenChange(false) }),
          },
        ]}
      />
      <ConfirmSheet
        open={debtNote}
        onOpenChange={setDebtNote}
        message="Не можна видалити контрагента з непогашеним боргом. Спершу спишіть борг або погасіть його в «Боргах»."
        actions={[{ label: "Відкрити «Борги»", onSelect: () => navigate("/debts") }]}
      />
    </Sheet>
  );
}
