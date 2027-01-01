import { Fragment, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import styled from "styled-components";

import { useExportPage, type ExportTab } from "../../../hooks/Settings/useExportPage";
import type { ReportOptions } from "../../../hooks/Stats/useStatsExport";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { useUserRole } from "../../../hooks/useUserRole";
import { getAccountsApi } from "../../../services/apiAccounts";
import { getCategoriesApi } from "../../../services/apiCategories";
import { getCounterpartiesApi } from "../../../services/apiCounterparties";
import { getUsersApi } from "../../../services/apiUsers";
import { Footnote, Switch } from "../../../mobile/ui/Field";
import { plural } from "../../../mobile/plural";
import { Amount, Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { Segmented } from "../../../mobile/ui/Segmented";
import { PrimaryButton } from "../../../mobile/ui/Sheet";
import { AccountsFilterSheet } from "../Statistics/AccountsFilterSheet";
import { PeriodSheet } from "../Statistics/PeriodSheet";
import { periodLabel, periodRange, type CustomRange, type PeriodKey } from "../Statistics/statistics";
import type { Category, Counterparty } from "../../../types";
import { formatMoney } from "../../../utils/helpers";
import { totalsOf, type StatementFormat } from "../../../utils/statementFile";
import { MultiPickSheet, type PickOption } from "./MultiPickSheet";
import { categoryPickOptions, counterpartyPickOptions } from "./pickOptions";
import { SettingsScreen } from "./SettingsScreen";

// Експорт: виписка або операції (Excel/CSV/PDF з фільтрами), звіт зі статистики, резервна копія (JSON).

interface InitialExport {
  /** 0 — «Весь час». */
  initialFrom?: number;
  initialTo?: number;
  initialAccountIds?: string[];
  initialTab?: ExportTab;
}

const FORMATS = [
  { value: "xlsx" as const, label: "Excel" },
  { value: "csv" as const, label: "CSV" },
  { value: "pdf" as const, label: "PDF" },
];

const TYPES: PickOption[] = [
  { id: "expense", label: "Витрати" },
  { id: "income", label: "Доходи" },
  { id: "transfer", label: "Перекази" },
  { id: "debt", label: "Борги" },
];

/** Головна дія завжди на виду, а не під прокруткою. */
const Action = styled.div`
  position: sticky;
  bottom: 0;
  z-index: 5;
  margin-bottom: -12px;
  padding: 16px 0 12px;
  /* Рядки тануть під кнопкою, а не визирають з-за неї. */
  background: linear-gradient(transparent, var(--m-bg) 16px);
`;

const money = (minor: number, currency: string) => formatMoney(minor, currency, "uk");
const dayInput = (ms: number) => format(new Date(ms), "yyyy-MM-dd");
const summary = (ids: string[], names: (id: string) => string | undefined) =>
  ids.length === 0 ? "Усі" : ids.length === 1 ? (names(ids[0]) ?? "1") : `Обрано ${ids.length}`;

export default function MobileExport() {
  usePageTitle("Експорт");
  const location = useLocation();
  const initial = (location.state as { export?: InitialExport } | null)?.export;
  // «‹» веде туди, звідки прийшли: до рахунку чи статистики, а не завжди в налаштування.
  const cameFrom = (location.state as { back?: { backLabel: string; backTo: string } } | null)?.back ?? {};
  const { isStartupper } = useUserRole();
  const [tab, setTab] = useState<ExportTab>(initial?.initialTab ?? "transactions");
  const [accountIds, setAccountIds] = useState<string[]>(initial?.initialAccountIds ?? []);
  const [filters, setFilters] = useState({ type: [] as string[], categoryIds: [] as string[], counterpartyIds: [] as string[], userIds: [] as string[] });
  const [kind, setKind] = useState<StatementFormat>("xlsx");
  const [report, setReport] = useState<ReportOptions>({ summary: true, categories: true, topTransactions: true, counterparties: true, tags: false });

  // Період: готовий варіант або свій діапазон; з екрана «Статистика» приходить свій.
  const [period, setPeriod] = useState<PeriodKey>(initial?.initialFrom ? "custom" : initial?.initialFrom === 0 ? "all" : "30d");
  const [custom, setCustom] = useState<CustomRange>(() => ({
    from: dayInput(initial?.initialFrom || Date.now() - 29 * 864e5),
    to: dayInput(initial?.initialTo ?? Date.now()),
  }));
  const [periodOpen, setPeriodOpen] = useState(false);
  const [accountsOpen, setAccountsOpen] = useState(false);
  const [pick, setPick] = useState<null | "type" | "category" | "counterparty" | "user">(null);

  const { data: accounts = [] } = useQuery({ queryKey: ["accounts"], queryFn: getAccountsApi });
  const { data: categories = [] } = useQuery({ queryKey: ["categories"], queryFn: getCategoriesApi });
  const { data: counterparties = [] } = useQuery({ queryKey: ["counterparties"], queryFn: getCounterpartiesApi });
  const { data: users = [] } = useQuery({ queryKey: ["users"], queryFn: getUsersApi });
  const { user } = useUserRole();

  const range = useMemo(() => periodRange(period, custom), [period, custom]);
  const { preview, refreshing, failed, busy, downloadOperations, downloadReport, downloadBackup } = useExportPage(tab, range, {
    accountIds,
    ...filters,
  });

  const count = preview?.rows.length ?? 0;
  const statement = preview?.accounts.length === 1 && preview.accounts[0].closing !== undefined ? preview.accounts[0] : undefined;
  const flows = useMemo(() => {
    const currencies = [...new Set(preview?.accounts.map((a) => a.currency))];
    return currencies.map((currency) => {
      const own = new Set(preview?.accounts.filter((a) => a.currency === currency).map((a) => a.id));
      return { currency, ...totalsOf(preview?.rows.filter((tx) => own.has(tx.account_id ?? "")) ?? []) };
    });
  }, [preview]);

  const filtered = Object.values(filters).some((ids) => ids.length > 0);

  const download = () =>
    tab === "backup" ? downloadBackup() : tab === "stats" ? downloadReport(report) : downloadOperations(kind);

  const categoryOptions = useMemo(() => categoryPickOptions(categories as Category[]), [categories]);
  const counterpartyOptions = useMemo(
    () => counterpartyPickOptions(counterparties as unknown as Counterparty[]),
    [counterparties],
  );
  const userOptions = useMemo<PickOption[]>(() => users.map((u) => ({ id: u.id, label: u.name })), [users]);

  const pickers = {
    type: { title: "Тип операцій", options: TYPES, value: filters.type, key: "type" },
    category: { title: "Категорії", options: categoryOptions, value: filters.categoryIds, key: "categoryIds" },
    counterparty: { title: "Контрагенти", options: counterpartyOptions, value: filters.counterpartyIds, key: "counterpartyIds" },
    user: { title: "Учасники", options: userOptions, value: filters.userIds, key: "userIds" },
  } as const;
  const current = pick ? pickers[pick] : null;
  const nameOf = (options: PickOption[]) => (id: string) => options.find((o) => o.id === id)?.label;

  const tabs = [
    { value: "transactions" as ExportTab, label: "Операції" },
    { value: "stats" as ExportTab, label: "Статистика" },
    ...(isStartupper ? [] : [{ value: "backup" as ExportTab, label: "Копія" }]),
  ];

  return (
    <SettingsScreen title="Експорт" {...cameFrom}>
      <Segmented label="Що експортувати" options={tabs} value={tab} onChange={setTab} />

      {tab !== "backup" && (
        <Section caption="Параметри">
          <Group>
            <Row onClick={() => setPeriodOpen(true)} title="Період" trailing={<Meta>{periodLabel(period, range)}</Meta>} chevron />
            <Row
              onClick={() => setAccountsOpen(true)}
              title="Рахунки"
              trailing={<Meta>{summary(accountIds, (id) => accounts.find((a) => a.id === id)?.name)}</Meta>}
              chevron
            />
          </Group>
        </Section>
      )}

      {tab === "transactions" && (
        <>
          <Section caption="Формат">
            <Segmented label="Формат файлу" options={FORMATS} value={kind} onChange={setKind} />
          </Section>
          <Section caption="Що буде у файлі">
            <Group aria-live="polite" aria-busy={refreshing}>
              {failed ? (
                <Row title="Не вдалося завантажити операції" subtitle="Перевірте звʼязок і спробуйте ще раз." />
              ) : !preview ? (
                <Row title="Рахуємо…" />
              ) : (
                <>
                  <Row
                    title="Операцій"
                    trailing={<Amount>{count}</Amount>}
                    subtitle={
                      preview.accounts.length > 1
                        ? `${preview.accounts.length} ${plural(preview.accounts.length, "рахунок", "рахунки", "рахунків")}${kind === "xlsx" ? ", кожен на своєму аркуші" : ""}`
                        : undefined
                    }
                  />
                  {statement && <Row title="На початок" trailing={<Amount>{money(statement.opening!, statement.currency)}</Amount>} />}
                  {flows.map((f) =>
                    flows.length > 1 ? (
                      <Row
                        key={f.currency}
                        title={f.currency}
                        subtitle={`Надійшло ${money(f.incoming, f.currency)}, пішло ${money(f.outgoing, f.currency)}`}
                        wrapSubtitle
                      />
                    ) : (
                      <Fragment key={f.currency}>
                        <Row title="Надійшло" trailing={<Amount>{money(f.incoming, f.currency)}</Amount>} />
                        <Row title="Пішло" trailing={<Amount>{money(-f.outgoing, f.currency)}</Amount>} />
                      </Fragment>
                    ),
                  )}
                  {statement && <Row title="На кінець" trailing={<Amount>{money(statement.closing!, statement.currency)}</Amount>} />}
                </>
              )}
            </Group>
            <Footnote>
              {filtered
                ? "З фільтрами у файл потрапляють лише вибрані операції, тому залишків у ньому не буде."
                : statement
                  ? "Повна виписка рахунку: є й залишок після кожної операції."
                  : kind === "csv"
                    ? "Залишки є у виписці одного рахунку або у форматах Excel і PDF."
                    : "Для кожного рахунку буде залишок на початок, на кінець і після кожної операції."}
            </Footnote>
          </Section>
          <Section caption="Лише деякі операції">
            <Group>
              <Row onClick={() => setPick("type")} title="Тип" trailing={<Meta>{summary(filters.type, nameOf(TYPES))}</Meta>} chevron />
              <Row onClick={() => setPick("category")} title="Категорії" trailing={<Meta>{summary(filters.categoryIds, (id) => categories.find((c) => c.id === id)?.name)}</Meta>} chevron />
              <Row onClick={() => setPick("counterparty")} title="Контрагенти" trailing={<Meta>{summary(filters.counterpartyIds, nameOf(counterpartyOptions))}</Meta>} chevron />
              <Row onClick={() => setPick("user")} title="Учасники" trailing={<Meta>{summary(filters.userIds, nameOf(userOptions))}</Meta>} chevron />
            </Group>
          </Section>
        </>
      )}

      {tab === "stats" && (
        <Section caption="Що включити у звіт">
          <Group>
            {(
              [
                ["summary", "Підсумки й місяці"],
                ["categories", "Категорії"],
                ["topTransactions", "15 найбільших витрат"],
                ["counterparties", "Контрагенти"],
                ["tags", "Теги"],
              ] as const
            ).map(([key, label]) => (
              <Row
                key={key}
                title={label}
                trailing={<Switch label={label} checked={report[key]} onChange={() => setReport({ ...report, [key]: !report[key] })} />}
              />
            ))}
          </Group>
          <Footnote>Звіт формується в Excel (.xlsx): кілька аркушів з різними зрізами даних за вибраний період і рахунки.</Footnote>
        </Section>
      )}

      {tab === "backup" && (
        <Section>
          <Group>
            <Row title="Дані операцій" subtitle="Рахунки, категорії, магазини, теги й операції у файлі JSON." wrapSubtitle />
          </Group>
          <Footnote>Бюджетів, цілей, активів, боргів, фото й документів у файлі немає. Збережіть його в надійному місці: там фінансові дані родини.</Footnote>
        </Section>
      )}

      <Action>
        <PrimaryButton type="button" disabled={busy || (tab === "transactions" && (count === 0 || refreshing))} onClick={() => void download()}>
          {busy ? "Готуємо файл…" : tab === "backup" ? "Завантажити копію" : tab === "stats" ? "Сформувати звіт" : preview && count === 0 ? "Операцій немає" : statement ? "Завантажити виписку" : "Завантажити"}
        </PrimaryButton>
      </Action>

      <PeriodSheet
        open={periodOpen}
        onOpenChange={setPeriodOpen}
        period={period}
        custom={custom}
        onPeriod={setPeriod}
        onCustom={(c) => {
          setPeriod("custom");
          setCustom(c);
        }}
      />
      <AccountsFilterSheet
        open={accountsOpen}
        onOpenChange={setAccountsOpen}
        accounts={accounts.filter((a) => !a.closed)}
        users={users}
        meId={user?.id}
        value={accountIds}
        onChange={setAccountIds}
      />
      {current && pick && (
        <MultiPickSheet
          key={pick}
          open
          onOpenChange={(o) => !o && setPick(null)}
          title={current.title}
          options={current.options}
          value={current.value}
          onChange={(ids) => setFilters({ ...filters, [current.key]: ids })}
        />
      )}
    </SettingsScreen>
  );
}
