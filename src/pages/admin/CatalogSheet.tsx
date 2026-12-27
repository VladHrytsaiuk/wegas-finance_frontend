import { useRef, useState, type ChangeEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { HiCheck } from "react-icons/hi2";
import toast from "react-hot-toast";

import { useArchiveCatalog, useSaveCatalog } from "../../hooks/Admin/useAdminCatalog";
import { AppearancePicker } from "../../mobile/ui/AppearancePicker";
import { NO_NAMES } from "../../mobile/bankNames";
import { brandLogo } from "../../mobile/brandLogo";
import { BankNames } from "../../mobile/ui/BankNames";
import { ConfirmSheet } from "../../mobile/ui/ConfirmSheet";
import { Footnote, RowInput } from "../../mobile/ui/Field";
import { Group, Meta, Row, Section } from "../../mobile/ui/Group";
import { SearchField } from "../../mobile/ui/SearchField";
import { Segmented } from "../../mobile/ui/Segmented";
import { PrimaryButton, Sheet, SheetTextButton } from "../../mobile/ui/Sheet";
import { LOGO_ACCEPT, LOGO_HINT, logoErrorText, readLogo } from "../../utils/logoFile";
import { Tile } from "../../mobile/ui/Tile";
import { matches } from "../../views/mobile/Settings/catalog";
import { errorText } from "../../views/mobile/Settings/family";
import { addCatalogNamesApi, forgetCatalogNameApi, getCatalogNamesApi } from "../../services/apiCounterpartyNames";
import type { CatalogKind, CatalogRecord } from "../../services/apiAdminCatalog";
import { plural } from "../../mobile/plural";
import type { CatalogConfig } from "./catalog";

// Запис загального довідника: категорія, група контрагентів або контрагент.

const MAX_LOGO_BYTES = 20 * 1024;
const DEFAULT_COLOR: Record<string, string> = { expense: "#f97316", income: "#22c55e" };
const DEFAULT_ICON: Record<string, string> = { shop: "HiBuildingStorefront", person: "HiUser", other: "HiGlobeAlt" };

export interface CatalogDraft {
  kind: CatalogKind;
  type: string;
  /** Без запису — створюємо новий. */
  record?: CatalogRecord;
  /** Куди покласти новий запис. */
  parentId?: string;
}

interface CatalogSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  draft: CatalogDraft;
  config: CatalogConfig;
  /** Усі групи каталогу (батьківські категорії або групи контрагентів). */
  groups: CatalogRecord[];
  /** Скільки записів лежить у цьому. */
  inside: number;
  onSaved: (record: CatalogRecord) => void;
}

const TITLES: Record<CatalogKind, [string, string]> = {
  categories: ["Нова категорія", "Категорія"],
  "counterparty-categories": ["Нова група", "Група"],
  counterparties: ["Новий контрагент", "Контрагент"],
};

export function CatalogSheet({ open, onOpenChange, draft, config, groups, inside, onSaved }: CatalogSheetProps) {
  const { kind, record } = draft;
  const isCounterparty = kind === "counterparties";
  const isCategory = kind === "categories";
  const save = useSaveCatalog();
  const queryClient = useQueryClient();
  const archive = useArchiveCatalog();
  const fileInput = useRef<HTMLInputElement>(null);

  const [type, setType] = useState(record?.type ?? draft.type);
  const [name, setName] = useState(record?.name ?? "");
  const [parentId, setParentId] = useState(
    record ? ((isCounterparty ? record.category_id : record.parent_id) ?? "") : (draft.parentId ?? ""),
  );
  const parent = groups.find((g) => g.id === parentId);
  const [color, setColor] = useState(record?.color || parent?.color || DEFAULT_COLOR[draft.type] || "#64748b");
  const [icon, setIcon] = useState(record ? (record.icon ?? "") : isCounterparty ? DEFAULT_ICON[draft.type] : "HiTag");
  // null: у новому записі логотип ще не чіпали, тож відомий бренд підставляємо за назвою.
  const [chosenLogo, setLogo] = useState<string | null>(record ? (record.logo ?? "") : null);
  const ready = isCounterparty && type !== "person" ? brandLogo(name) : null;
  const logo = chosenLogo ?? ready ?? "";
  // Запис посилається на файл, якого немає: поводимось, ніби логотипа ще не додали.
  const [missing, setMissing] = useState("");
  const hasLogo = !!logo && missing !== logo;
  const [appearance, setAppearance] = useState(false);
  const [picking, setPicking] = useState(false);
  const [query, setQuery] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [names, setNames] = useState(NO_NAMES);
  // Старий сервер назв не вміє: тоді просто немає списку.
  const { data: known } = useQuery({
    queryKey: ["admin", "counterparty-names", record?.id ?? ""],
    queryFn: () => getCatalogNamesApi(record?.id ?? "new"),
    enabled: open && isCounterparty,
    retry: false,
  });

  // Тип визначає, у витрати чи в доходи йде запис, тож уживаному його не міняємо.
  const typeLocked =
    !!record && ((!isCounterparty && inside > 0) || (isCategory && (record.usage_count ?? 0) > 0));
  const canNest = isCounterparty || (isCategory && inside === 0);
  const parents = groups.filter((g) => g.type === type && !g.is_archived && g.id !== record?.id);
  const pending = save.isPending || archive.isPending;

  const changeType = (next: string) => {
    if (next === type) return;
    setType(next);
    setParentId("");
    if (record) return;
    if (isCounterparty) setIcon(DEFAULT_ICON[next]);
    else if (DEFAULT_COLOR[next]) setColor(DEFAULT_COLOR[next]);
  };

  const pickLogo = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    readLogo(file, MAX_LOGO_BYTES).then(setLogo, (error) => toast.error(logoErrorText(error)));
  };

  const submit = () => {
    const base = { name: name.trim(), type, icon };
    const input = isCounterparty
      ? { ...base, logo, category_id: parentId || null }
      : isCategory
        ? { ...base, color, parent_id: parentId || "" }
        : { ...base, color };
    save.mutate(
      { kind, input, id: record?.id },
      {
        onSuccess: async (saved) => {
          const { id } = saved as CatalogRecord;
          try {
            for (const gone of names.removed) await forgetCatalogNameApi(gone);
            if (names.added.length) await addCatalogNamesApi(id, names.added);
          } catch (error) {
            toast.error(errorText(error, "Не вдалося зберегти назви"));
          }
          if (names.added.length || names.removed.length) void queryClient.invalidateQueries({ queryKey: ["admin", "counterparty-names"] });
          onSaved(saved as CatalogRecord);
          onOpenChange(false);
        },
      },
    );
  };

  const choose = (id: string) => {
    setParentId(id);
    setPicking(false);
    setQuery("");
  };
  const check = <HiCheck size={20} color="var(--m-accent)" aria-label="Обрано" />;
  const parentTitle = isCounterparty ? "Група" : "Батьківська";
  const noParent = isCounterparty ? "Без групи" : "Немає (верхній рівень)";
  const word = TITLES[kind];

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={record ? word[1] : word[0]}
      footer={
        <PrimaryButton type="button" disabled={!name.trim() || pending} onClick={submit}>
          {record ? "Зберегти" : "Додати"}
        </PrimaryButton>
      }
    >
      {!typeLocked && <Segmented label="Тип" options={config.types} value={type} onChange={changeType} />}

      <Section>
        <Group>
          <Row
            title="Назва"
            trailing={<RowInput name="title" aria-label="Назва" value={name} onChange={(e) => setName(e.target.value)} />}
          />
          <Row
            onClick={() => setAppearance(true)}
            leading={<Tile logo={logo} iconName={icon || parent?.icon} color={isCounterparty ? parent?.color : color} size={30} onLogoError={() => setMissing(logo)} />}
            title={isCounterparty ? "Іконка" : "Вигляд"}
            trailing={<Meta>{hasLogo ? "Замінена логотипом" : isCounterparty ? "" : "Колір, іконка"}</Meta>}
            chevron
          />
          {isCounterparty && (
            <Row
              onClick={hasLogo ? () => setLogo("") : () => fileInput.current?.click()}
              title="Логотип"
              trailing={<Meta>{hasLogo ? "Прибрати" : logo ? "Файлу немає, завантажити" : "Завантажити"}</Meta>}
            />
          )}
          {!hasLogo && ready && (
            <Row onClick={() => setLogo(ready)} leading={<Tile logo={ready} size={30} />} title="Є готовий логотип" trailing={<Meta>Поставити</Meta>} />
          )}
          {canNest && (
            <Row
              onClick={() => setPicking(true)}
              title={parentTitle}
              trailing={<Meta>{parent?.name ?? (isCounterparty ? "Без групи" : "Немає")}</Meta>}
              chevron
            />
          )}
          {typeLocked && (
            <Row title="Тип" trailing={<Meta>{config.types.find((t) => t.value === type)?.label}</Meta>} />
          )}
        </Group>
        <Footnote>
          {isCounterparty && `${LOGO_HINT} `}
          {typeLocked && "Тип не змінюється, поки тут є записи чи операції. "}
          {record
            ? "Зміни побачать усі сімʼї, крім тих, що виправили цей запис у себе."
            : "Зʼявиться в усіх сімей, крім тих, де така назва вже є."}
        </Footnote>
      </Section>
      <input ref={fileInput} type="file" accept={LOGO_ACCEPT} hidden onChange={pickLogo} />

      {known && (
        <BankNames
          saved={known.names}
          draft={names}
          onChange={setNames}
          hint="За цими назвами магазин упізнають у всіх сімей. Імена людей сюди не вписуйте."
        />
      )}

      {record && (
        <Section>
          <Group>
            <Row
              onClick={() => setConfirm(true)}
              disabled={pending}
              title={<span style={{ color: "var(--m-danger)" }}>Прибрати в архів</span>}
            />
          </Group>
          {record.system_key && (
            <Footnote style={{ overflowWrap: "anywhere" }}>
              Системний ключ: <span translate="no">{record.system_key}</span>
            </Footnote>
          )}
        </Section>
      )}

      <AppearancePicker
        hideColor={isCounterparty}
        open={appearance}
        onOpenChange={setAppearance}
        color={(isCounterparty ? parent?.color : color) || "#64748b"}
        icon={icon}
        onChange={(v) => {
          setColor(v.color);
          setIcon(v.icon);
        }}
      />

      <Sheet
        nested
        open={picking}
        onOpenChange={setPicking}
        title={parentTitle}
        hideCancel
        trailing={
          <SheetTextButton type="button" $bold onClick={() => setPicking(false)}>
            Готово
          </SheetTextButton>
        }
      >
        {parents.length > 6 && <SearchField value={query} onChange={setQuery} label="Пошук" />}
        <Group>
          {!query.trim() && <Row onClick={() => choose("")} title={noParent} trailing={!parentId && check} />}
          {parents
            .filter((g) => matches(g.name, query))
            .map((g) => (
              <Row
                key={g.id}
                onClick={() => choose(g.id)}
                leading={<Tile iconName={g.icon} color={g.color} size={30} />}
                title={g.name}
                trailing={g.id === parentId && check}
              />
            ))}
        </Group>
      </Sheet>

      <ConfirmSheet
        open={confirm}
        onOpenChange={setConfirm}
        message={archiveMessage(record?.name ?? "", kind, inside)}
        actions={[
          {
            label: "Прибрати в архів",
            destructive: true,
            onSelect: () => record && archive.mutate({ kind, id: record.id }, { onSuccess: () => onOpenChange(false) }),
          },
        ]}
      />
    </Sheet>
  );
}

function archiveMessage(name: string, kind: CatalogKind, inside: number) {
  const keep = "Нові сімʼї цього не отримають, у наявних усе залишиться. З архіву можна повернути.";
  if (inside === 0) return `Прибрати «${name}» в архів? ${keep}`;
  return kind === "categories"
    ? `Прибрати «${name}» в архів разом із ${inside} ${plural(inside, "підкатегорією", "підкатегоріями", "підкатегоріями")}? ${keep}`
    : `Прибрати групу «${name}» в архів? ${inside} ${plural(inside, "контрагент залишиться", "контрагенти залишаться", "контрагентів залишаться")} без групи. ${keep}`;
}
