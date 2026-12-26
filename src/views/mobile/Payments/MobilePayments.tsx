import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { addDays, format } from "date-fns";
import { uk } from "date-fns/locale";
import { HiArrowsRightLeft, HiPlus, HiXMark } from "react-icons/hi2";
import styled from "styled-components";

import { useSettings } from "../../../context/SettingsContext";
import { Block, Column, Columns } from "../../../desktop/Board";
import { desk } from "../../../desktop/pane";
import { QuietButton } from "../../../desktop/QuietButton";
import { useExchangeRates } from "../../../hooks/useExchangeRates";
import { useIsMobile } from "../../../hooks/useIsMobile";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { inMonthName } from "../../../mobile/months";
import { plural } from "../../../mobile/plural";
import { Empty } from "../../../mobile/ui/Empty";
import { Footnote } from "../../../mobile/ui/Field";
import { Amount, Group, Row, Section } from "../../../mobile/ui/Group";
import { ScreenState } from "../../../mobile/ui/Loader";
import { NavBar, NavButton } from "../../../mobile/ui/NavBar";
import { Body, MoneyText, Page, SortButton } from "../../../mobile/ui/Page";
import { RowLine } from "../../../mobile/ui/RowLine";
import { LargeTitle } from "../../../mobile/ui/Screen";
import { Tile } from "../../../mobile/ui/Tile";
import { useUrlState } from "../../../mobile/useUrlState";
import { getCategoriesApi } from "../../../services/apiCategories";
import type { ReminderKind } from "../../../services/apiReminders";
import type { OperationTemplate, TemplateInput } from "../../../services/apiTemplates";
import type { Category } from "../../../types";
import { formatMoney } from "../../../utils/helpers";
import { AddSheet } from "../AddSheet/AddSheet";
import { REMINDER_ICONS } from "../Reminders/reminders";
import { TemplateMenu } from "../Templates/TemplateMenu";
import { TemplateSheet } from "../Templates/TemplateSheet";
import { emptyTemplate, initialFromTemplate, monthlyAmount, nextDateText, templateRepeatLabel } from "../Templates/templates";
import { MonthGrid, MonthHead } from "./MonthGrid";
import { MONTHS_AHEAD, plannedTotals, shiftMonth, templateFromSuggestion, toDate, toDay, type Planned } from "./planned";
import { usePlanned, useSuggestions } from "./usePlanned";

// Календар платежів: що, коли й скільки доведеться заплатити. Платежі беруться з
// регулярних шаблонів, строки — зі страховок, ТО й власних нагадувань.

const Total = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 15px;
  line-height: 1.4;
  color: var(--m-label-2);
  font-variant-numeric: tabular-nums;

  strong {
    font-variant-numeric: normal;
    font-size: 38px;
    line-height: 1.1;
    font-weight: 650;
    letter-spacing: -0.03em;
    color: var(--m-label);
    overflow-wrap: anywhere;
  }

  small {
    font-size: 0.6em;
    color: var(--m-label-2);
  }

  ${desk} {
    font-size: 14px;

    strong {
      font-size: 34px;
    }
  }
`;

const Calendar = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const Warn = styled.span`
  color: var(--m-warn);
`;

/** Рік уже названо над календарем. */
const dayText = (day: string) => format(toDate(day), "d\u00a0MMMM", { locale: uk });

/** Скільки платежів наступного місяця показати, коли в цьому вже нічого. */
const SOON = 5;
/** За скільки днів до строку платіж уже записують; той самий запас має сервер. */
const PAY_EARLY = 10;

const DATE_NAME: Partial<Record<ReminderKind, string>> = { insurance: "страховка", service: "ТО", custom: "нагадування" };

export default function MobilePayments() {
  usePageTitle("Платежі");
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { currency, language } = useSettings();
  const { convert } = useExchangeRates();
  const now = format(new Date(), "yyyy-MM");
  const last = shiftMonth(now, MONTHS_AHEAD);
  const [asked, setMonth] = useUrlState<string>("month", now);
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(asked) && asked >= now && asked <= last ? asked : now;
  const { list, totals, templates, accounts, today, isLoading, isSuccess } = usePlanned(month);
  const { suggestions, isLoading: searching, dismiss, addAll } = useSuggestions();
  const { data: categories = [] } = useQuery({ queryKey: ["categories"], queryFn: getCategoriesApi });
  const [selected, setSelected] = useState("");
  const [paying, setPaying] = useState<OperationTemplate | null>(null);
  const [editing, setEditing] = useState<{ template?: OperationTemplate; initial?: TemplateInput } | null>(null);

  const go = (by: number) => {
    setSelected("");
    setMonth(shiftMonth(month, by));
  };
  const money = (amount: number, code = currency, cents = false) => formatMoney(amount, code, language, cents);
  const monthDate = toDate(`${month}-01`);
  const monthTitle = format(monthDate, "LLLL yyyy", { locale: uk });
  const inMonth = inMonthName(monthDate.getMonth());
  const payable = toDay(addDays(toDate(today), PAY_EARLY));
  const isNow = month === now;

  const overdue = list.filter((p) => p.day < today || p.template?.auto_error);
  const ahead = list.filter((p) => !overdue.includes(p));
  // Наприкінці місяця порожньо, а платежі вже за кілька днів: показуємо їх одразу.
  const following = usePlanned(shiftMonth(now, 1)).list;
  const soon = isNow && !selected && ahead.length === 0 ? following.slice(0, SOON) : [];
  const shown = selected ? list.filter((p) => p.day === selected) : ahead;

  const regular = templates.filter((t) => t.repeat);
  const perMonth = regular.reduce((sum, t) => sum + (convert(monthlyAmount(t), accounts.find((a) => a.id === t.account_id)?.currency ?? currency, currency) ?? 0), 0);

  const sumOf = (items: Planned[]) => {
    const day = plannedTotals(items, convert, currency);
    return day.out > 0 ? money(day.out) : day.in > 0 ? `+${money(day.in)}` : "";
  };
  const add = () =>
    setEditing({ initial: { ...emptyTemplate(), repeat: "month", next_date: selected > today ? selected : isNow ? today : `${month}-01`, lead_days: 1 } });

  const row = (p: Planned) => {
    const late = p.day < today;
    const when = late ? `мало бути ${nextDateText(p.day)}` : p.day === today ? "сьогодні" : dayText(p.day);
    if (p.reminder) {
      const text = `${when}, ${DATE_NAME[p.reminder.kind] ?? "нагадування"}`;
      return (
        <Row
          key={p.key}
          to={p.reminder.link ?? "/reminders"}
          leading={<Tile icon={REMINDER_ICONS[p.reminder.kind]} tint={late ? "orange" : "gray"} />}
          title={p.title}
          subtitle={late ? <Warn>{text}</Warn> : text}
          wrapSubtitle
        />
      );
    }
    const t = p.template!;
    const account = accounts.find((a) => a.id === t.account_id);
    const category = (categories as Category[]).find((c) => c.id === t.category_id);
    const text = t.auto_error || [when, t.auto ? "запишеться сам" : account?.name].filter(Boolean).join(", ");
    // Записати можна лише близький, і лише там, де це не зробить банк чи сам застосунок.
    const canPay = p.nearest && p.day <= payable && !t.auto && !account?.is_synced;
    const line = (
      <Row
        key={p.key}
        onClick={() => (canPay ? setPaying(t) : setEditing({ template: t }))}
        leading={p.kind === "move" ? <Tile icon={<HiArrowsRightLeft size={20} />} /> : <Tile iconName={category?.icon} color={category?.color} />}
        title={p.title}
        subtitle={late || t.auto_error ? <Warn>{text}</Warn> : text}
        wrapSubtitle
        trailing={p.amount > 0 && <Amount $tone={p.kind === "in" ? "income" : p.kind === "move" ? "muted" : "default"}>{`${p.kind === "in" ? "+" : ""}${money(p.amount, p.currency, p.amount % 100 !== 0)}`}</Amount>}
      />
    );
    if (!p.nearest) return line;
    return (
      <RowLine key={p.key}>
        {line}
        <TemplateMenu template={t} onEdit={() => setEditing({ template: t })} asPayment />
      </RowLine>
    );
  };

  const notes = [
    totals.in > 0 && `Прийде ${money(totals.in)}.`,
    totals.unknown > 0 && `Ще ${totals.unknown} ${plural(totals.unknown, "платіж", "платежі", "платежів")} без суми.`,
  ].filter(Boolean);
  const empty = isSuccess && regular.length === 0 && list.length === 0 && following.length === 0;

  const calendar = (
    <>
      {(totals.out > 0 || notes.length > 0) && (
        <Total>
          <span>{isNow ? `Ще сплатити ${inMonth}` : `Сплатити ${inMonth}`}</span>
          <strong>
            <MoneyText value={money(totals.out)} />
          </strong>
          {notes.length > 0 && <span>{notes.join(" ")}</span>}
        </Total>
      )}
      <Calendar>
        <MonthHead title={monthTitle} onPrev={month > now ? () => go(-1) : undefined} onNext={month < last ? () => go(1) : undefined} />
        <MonthGrid month={month} title={monthTitle} today={today} list={list} selected={selected} onSelect={setSelected} sumOf={sumOf} />
      </Calendar>
      {!selected && overdue.length > 0 && (
        <Section title="Потребує уваги">
          <Group>{overdue.map(row)}</Group>
        </Section>
      )}
      {shown.length > 0 ? (
        <Section
          title={selected ? dayText(selected) : isNow ? "Попереду" : "Платежі й строки"}
          action={selected ? <SortButton onClick={() => setSelected("")}>Увесь місяць</SortButton> : undefined}
        >
          <Group>{shown.map(row)}</Group>
        </Section>
      ) : (
        overdue.length === 0 && soon.length === 0 && <Footnote>{isNow ? "До кінця місяця платежів більше немає." : `Платежів ${inMonth} немає.`}</Footnote>
      )}
      {soon.length > 0 && (
        <Section title={`Далі, ${inMonthName((monthDate.getMonth() + 1) % 12)}`} action={following.length > SOON ? <SortButton onClick={() => go(1)}>Усі {following.length}</SortButton> : undefined}>
          <Group>{soon.map(row)}</Group>
        </Section>
      )}
    </>
  );

  // Без категорії платіж не збережеться: такий додають через форму.
  const ready = suggestions.filter((s) => s.category_id && s.title);
  const found = suggestions.length > 0 && (
    <Section
      title="Схоже на підписки"
      action={
        ready.length > 1 && (
          <SortButton disabled={addAll.isPending} onClick={() => addAll.mutate(ready)}>
            {addAll.isPending ? "Додаємо…" : "Додати всі"}
          </SortButton>
        )
      }
    >
      <Group>
        {suggestions.map((s) => (
          <RowLine key={s.key}>
            <Row
              onClick={() => setEditing({ initial: templateFromSuggestion(s) })}
              leading={<Tile iconName={(categories as Category[]).find((c) => c.id === s.category_id)?.icon} color={(categories as Category[]).find((c) => c.id === s.category_id)?.color} />}
              title={s.title}
              subtitle={`${templateRepeatLabel(s.repeat)}, востаннє ${nextDateText(s.last_date)}`}
              wrapSubtitle
              trailing={<Amount>{money(s.amount, accounts.find((a) => a.id === s.account_id)?.currency, s.amount % 100 !== 0)}</Amount>}
            />
            <Dismiss aria-label={`Не пропонувати: ${s.title}`} title="Не пропонувати" disabled={dismiss.isPending} onClick={() => dismiss.mutate(s)}>
              <HiXMark size={20} aria-hidden="true" />
            </Dismiss>
          </RowLine>
        ))}
      </Group>
      <Footnote>Ці списання повторюються у ваших операціях. Натисніть, щоб перевірити й додати в календар.</Footnote>
    </Section>
  );

  const summary = regular.length > 0 && (
    <Section title="Регулярні витрати">
      <Group>
        {perMonth > 0 && <Row title="На місяць" trailing={<Amount>{money(perMonth)}</Amount>} />}
        {perMonth > 0 && <Row title="На рік" trailing={<Amount>{money(perMonth * 12)}</Amount>} />}
        <Row to="/templates" title="Усі регулярні платежі" trailing={<Amount $tone="muted">{regular.length}</Amount>} chevron />
      </Group>
    </Section>
  );

  // Пропозиції стоять поруч: доки їх шукаємо, не вирішуємо, порожньо тут чи ні.
  const waiting = isLoading || (empty && searching);
  // Праворуч нічого показати: одна панель на весь екран.
  const single = !found && !summary;
  const main = waiting ? (
    <ScreenState loading />
  ) : empty ? (
    <Empty pose="vidkladaiemo" title="Платежів ще немає" action={{ label: "Додати платіж", onClick: add }}>
      Додайте оренду, інтернет чи підписку, і тут буде видно, що й коли доведеться заплатити.
    </Empty>
  ) : (
    calendar
  );

  return (
    <Page>
      {isMobile ? (
        <>
          <NavBar
            backLabel="Ще"
            onBack={() => navigate("/more")}
            trailing={
              <NavButton type="button" aria-label="Новий платіж" onClick={add}>
                <HiPlus size={24} aria-hidden="true" />
              </NavButton>
            }
          />
          <Body>
            <LargeTitle title="Платежі" />
            {/* Знайдені підписки корисніші за порожній екран. */}
            {!(empty && found) && main}
            {found}
            {summary}
          </Body>
        </>
      ) : (
        <Columns>
          <Column style={single ? { gridColumn: "1 / -1" } : undefined}>
            <Block $fill={waiting || empty}>
              <LargeTitle
                title="Платежі"
                trailing={
                  <QuietButton onClick={add}>
                    <HiPlus size={18} aria-hidden="true" />
                    Новий платіж
                  </QuietButton>
                }
              />
              {main}
            </Block>
          </Column>
          {!single && (
            <Column>
              <Block>{found}</Block>
              <Block>{summary}</Block>
            </Column>
          )}
        </Columns>
      )}

      {paying && <AddSheet key={paying.id} open onOpenChange={(open) => !open && setPaying(null)} onUpload={() => undefined} prefill={initialFromTemplate(paying)} title={paying.title} />}
      {editing && <TemplateSheet template={editing.template} initial={editing.initial} asPayment onClose={() => setEditing(null)} />}
    </Page>
  );
}

const Dismiss = styled.button.attrs({ type: "button" })`
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: none;
  background: none;
  color: var(--m-label-3);
  cursor: pointer;

  @media (hover: hover) {
    &:hover {
      color: var(--m-label);
    }
  }
`;
