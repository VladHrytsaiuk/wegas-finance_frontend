import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { HiOutlineArrowDownTray } from "react-icons/hi2";
import toast from "react-hot-toast";

import { exportTaxApi, getTaxApi, setTaxStatusApi, type InvestTaxLine, type InvestTaxSection, type TaxStatus } from "../../../services/apiInvest";
import { useIsMobile } from "../../../hooks/useIsMobile";
import { Empty } from "../../../mobile/ui/Empty";
import { Footnote, TextAction } from "../../../mobile/ui/Field";
import { plural } from "../../../mobile/plural";
import { Amount, Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { ActionButton, Actions, MoneyText } from "../../../mobile/ui/Page";
import { Sheet, SheetTextButton } from "../../../mobile/ui/Sheet";
import { QuietButton } from "../../../desktop/QuietButton";
import { DataState } from "./DataState";
import { Picklist } from "./fields";
import { dayText, daysTo, exact, isNegative, isZero, percent, price, quantity, shortDay, signed } from "./format";
import { InvestScreen } from "./layout";
import { Big, Facts, Label, Lead, Notice, Stack } from "./parts";
import { showError, useRefreshInvest, useSaveInvestSettings, useInvestSettings } from "./useInvest";

// Податки за рік: скільки, за що і до якої дати. Кожну суму можна розгорнути до
// операцій, а файл віддати бухгалтеру. Це чернетка, і про це сказано прямо.

const uah = (value: string | number) => exact(value, "UAH");

const STATUS: Record<TaxStatus, string> = { draft: "Ще не подано", filed: "Подано", paid: "Сплачено" };

function when(day: string) {
  const days = daysTo(day);
  if (days === 0) return `${dayText(day)}, це сьогодні`;
  return days > 0 && days <= 120 ? `${dayText(day)}, через ${days}\u00a0${plural(days, "день", "дні", "днів")}` : dayText(day);
}

/** Рядок лише про утриманий податок: виплату записано окремою операцією. */
const isTax = (l: InvestTaxLine) => isZero(l.proceeds) && !isZero(l.withheld);

function LinesSheet({ section, onClose }: { section: InvestTaxSection; onClose: () => void }) {
  const lines = section.lines ?? [];
  const [limit, setLimit] = useState(100);
  const profit = section.method === "profit";
  return (
    <Sheet
      open
      wide
      hideCancel
      onOpenChange={(open) => !open && onClose()}
      title={section.name}
      trailing={
        <SheetTextButton type="button" $bold onClick={onClose}>
          Готово
        </SheetTextButton>
      }
    >
      <Lead>{section.explain}</Lead>
      <Group>
        {profit && <Row title="Отримано від продажу" trailing={<Amount>{uah(section.proceeds)}</Amount>} />}
        {profit && <Row title="Витрачено на купівлю" trailing={<Amount>{uah(section.cost)}</Amount>} />}
        <Row title={profit ? (isNegative(section.result) ? "Збиток" : "Прибуток") : "Отримано"} trailing={<Amount>{uah(profit ? section.result : section.proceeds)}</Amount>} />
        {!isZero(section.loss_before) && <Row title="Збиток минулих років" trailing={<Amount>{uah(section.loss_before)}</Amount>} />}
        {!isZero(section.loss_after) && <Row title="Перенесеться на наступний рік" trailing={<Amount>{uah(section.loss_after)}</Amount>} />}
        {!isZero(section.income_tax) && <Row title={`ПДФО ${percent(section.rate_income, 2)}`} trailing={<Amount>{uah(section.income_tax)}</Amount>} />}
        {!isZero(section.military_tax) && <Row title={`Військовий збір ${percent(section.rate_military, 2)}`} trailing={<Amount>{uah(section.military_tax)}</Amount>} />}
        {!isZero(section.withheld) && <Row title="Уже утримали" trailing={<Amount>{uah(section.withheld)}</Amount>} />}
        {!isZero(section.credit) && <Row title="Зараховано закордонний податок" trailing={<Amount>−{uah(section.credit)}</Amount>} />}
      </Group>
      {lines.length > 0 && (
        <Section caption={`Операції, ${lines.length}`}>
          <Group>
            {lines.slice(0, limit).map((l, i) => (
              <Row
                key={`${l.operation_id}-${i}`}
                to={l.operation_id ? `/investments/operations/${l.operation_id}` : undefined}
                title={l.name}
                subtitle={[
                  `${l.title}${Number(l.quantity) ? ` ${quantity(l.quantity, l.unit)}` : ""}, ${shortDay(l.date)}`,
                  profit && l.opened_on && `куплено ${shortDay(l.opened_on)}`,
                  !isTax(l) && !isZero(l.withheld) && `утримали ${uah(l.withheld)}`,
                  l.currency !== "UAH" && `${exact(l.amount, l.currency)} за курсом ${price(l.rate, "UAH")}`,
                ]
                  .filter(Boolean)
                  .join("; ")}
                wrapSubtitle
                trailing={<Amount>{profit ? signed(l.result, "UAH", exact) : isTax(l) ? `−${uah(l.withheld)}` : uah(l.proceeds)}</Amount>}
              />
            ))}
            {lines.length > limit && <Row onClick={() => setLimit(limit + 200)} title={<span style={{ color: "var(--m-accent)" }}>Показати ще</span>} trailing={<Meta>{lines.length - limit}</Meta>} />}
          </Group>
        </Section>
      )}
      {(section.note || section.source) && (
        <Footnote style={{ margin: 0 }}>
          {section.note} {section.source && `Підстава: ${section.source}.`}
        </Footnote>
      )}
    </Sheet>
  );
}

export default function InvestTaxes() {
  const isMobile = useIsMobile();
  const refresh = useRefreshInvest();
  const [params, setParams] = useSearchParams();
  const year = Number(params.get("year")) || 0;
  const [section, setSection] = useState<InvestTaxSection | null>(null);
  const query = useQuery({ queryKey: ["invest", "tax", year], queryFn: () => getTaxApi(year), placeholderData: (previous) => previous });
  const { data } = query;
  const { data: settings } = useInvestSettings();
  const saveSettings = useSaveInvestSettings();

  const status = useMutation({
    mutationFn: ({ year, status }: { year: number; status: TaxStatus }) => setTaxStatusApi(year, status),
    onSuccess: async () => {
      await refresh();
      toast.success("Збережено");
    },
    onError: showError("Не вдалося зберегти"),
  });
  const download = useMutation({
    mutationFn: async (which: number) => {
      const [{ saveAs }, blob] = await Promise.all([import("file-saver"), exportTaxApi(which)]);
      saveAs(blob, `Податки_інвестиції_${which}.xlsx`);
    },
    onError: showError("Не вдалося підготувати файл"),
  });

  if (!data) {
    return (
      <InvestScreen title="Податки">
        <DataState query={query} />
      </InvestScreen>
    );
  }

  const years = data.years ?? [];
  const sections = data.sections ?? [];
  const taxed = sections.filter((s) => s.method !== "exempt" && s.method !== "withheld");
  const free = sections.filter((s) => !taxed.includes(s));
  const pick = years.length > 1 && (
    <Picklist
      label="Рік"
      value={String(data.year)}
      options={years.map((y) => ({ value: String(y.year), label: String(y.year) }))}
      onChange={(value) => setParams({ year: value }, { replace: true })}
    />
  );
  const exportButton = (
    <QuietButton onClick={() => download.mutate(data.year)} disabled={download.isPending}>
      <HiOutlineArrowDownTray size={17} aria-hidden="true" />
      {download.isPending ? "Готуємо…" : "Excel"}
    </QuietButton>
  );
  const sectionRow = (s: InvestTaxSection) => (
    <Row
      key={s.rule_id}
      onClick={() => setSection(s)}
      title={s.name}
      subtitle={s.explain}
      wrapSubtitle
      trailing={<Amount $tone={isZero(s.due) || s.review ? "muted" : "default"}>{s.review ? "уточніть" : isZero(s.due) ? "0 ₴" : uah(s.due)}</Amount>}
      chevron
    />
  );

  // Тут податку до сплати немає, тож «0 ₴» нічого не казав: показуємо, скільки отримали.
  const freeRow = (s: InvestTaxSection) => (
    <Row
      key={s.rule_id}
      onClick={() => setSection(s)}
      title={s.name}
      subtitle={isZero(s.withheld) ? s.explain : `Під час виплати вже утримали ${uah(s.withheld)} податку.`}
      wrapSubtitle
      trailing={<Amount>{uah(s.proceeds)}</Amount>}
      chevron
    />
  );
  const withheld = free.reduce((sum, s) => sum + Number(s.withheld), 0);

  const rules = (
    <Section key="rules" title="Правила">
      <Group>
        <Row to="/investments/taxes/rules" title="Ставки й пільги" subtitle="Можна виправити, коли закон зміниться" chevron />
      </Group>
    </Section>
  );
  if (sections.length === 0) {
    return (
      <InvestScreen title={`Податки за ${data.year}`} trailing={pick} side={[rules]}>
        <Empty pose="spokiy" title="Декларувати нічого">За цей рік не було ні продажів, ні виплат.</Empty>
      </InvestScreen>
    );
  }

  const next: Record<TaxStatus, { status: TaxStatus; label: string } | null> = {
    draft: { status: "filed", label: "Декларацію подано" },
    filed: isZero(data.due) ? null : { status: "paid", label: "Податок сплачено" },
    paid: null,
  };
  const step = data.declare && !data.unfinished ? next[data.status] : null;

  return (
    <InvestScreen
      title={`Податки за ${data.year}`}
      trailing={
        <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {pick}
          {!isMobile && exportButton}
        </span>
      }
      side={[
        data.declare && (
          <Section key="dates" title="Що і коли">
            <Group>
              <Row title="Подати декларацію" subtitle={`до ${when(data.file_by)}`} trailing={data.status !== "draft" ? <Meta style={{ color: "var(--m-accent)" }}>Подано</Meta> : undefined} />
              <Row
                title="Сплатити податок"
                subtitle={`до ${when(data.pay_by)}`}
                trailing={data.status === "paid" ? <Meta style={{ color: "var(--m-accent)" }}>Сплачено</Meta> : <Amount>{uah(data.due)}</Amount>}
              />
            </Group>
            {step && (
              <Actions style={{ marginTop: 12 }}>
                <ActionButton disabled={status.isPending} onClick={() => status.mutate({ year: data.year, status: step.status })}>
                  {step.label}
                </ActionButton>
              </Actions>
            )}
            {data.status !== "draft" && (
              <Footnote>
                {STATUS[data.status]} {dayText(data.status === "paid" ? data.paid_on : data.filed_on)}.{" "}
                <TextAction onClick={() => status.mutate({ year: data.year, status: data.status === "paid" ? "filed" : "draft" })}>Скасувати позначку</TextAction>
              </Footnote>
            )}
            <Footnote>Нагадаємо заздалегідь. Подати можна в електронному кабінеті: cabinet.tax.gov.ua.</Footnote>
          </Section>
        ),
        rules,
      ]}
    >
      <Stack $gap={14}>
        <div>
          <Label>{data.unfinished ? "Уже набігло цього року" : data.declare ? "До сплати" : "Платити не треба"}</Label>
          <Big>
            <MoneyText value={uah(data.due)} />
          </Big>
        </div>
        {!isZero(data.due) && (
          <Facts>
            <div>
              <dt>ПДФО</dt>
              <dd>{uah(data.income_tax)}</dd>
            </div>
            <div>
              <dt>Військовий збір</dt>
              <dd>{uah(data.military_tax)}</dd>
            </div>
          </Facts>
        )}
        {(data.unfinished || withheld > 0) && (
          <Lead>
            {withheld > 0 && (isZero(data.due) ? `${uah(withheld.toFixed(2))} податку вже утримали під час виплат, доплачувати не треба. ` : `Ще ${uah(withheld.toFixed(2))} податку вже утримали під час виплат, у цю суму вони не входять. `)}
            {data.unfinished && "Рік ще триває, тож сума може змінитися."}
          </Lead>
        )}
      </Stack>
      <Notice>
        <strong>Це чернетка для перевірки бухгалтером</strong>
        Рахуємо за вашим журналом, курсами НБУ й чинними ставками, але не знаємо решти ваших доходів і пільг.
      </Notice>
      {data.problems > 0 && (
        <Group>
          <Row to="/investments/operations?problems=1" title="Є операції, які треба перевірити" subtitle="Через них сума може бути неточною" chevron />
        </Group>
      )}
      {data.transition_choice && (
        <Section title="Крипта, куплена до 1 липня 2027">
          <Lead>
            За перехідним правилом: {uah(data.due_with)}, за звичайним: {uah(data.due_without)}. {data.transition_used ? "Зараз взято перехідне." : "Зараз взято звичайне."}
          </Lead>
          <Group>
            <Row
              title="Як рахувати"
              trailing={
                <Picklist
                  label="Правило для крипти"
                  value={settings?.crypto_transition ?? "auto"}
                  onChange={(value) => saveSettings.mutate({ crypto_transition: value as "auto" })}
                  options={[
                    { value: "auto", label: "де податок менший" },
                    { value: "always", label: "завжди перехідне" },
                    { value: "never", label: "завжди звичайне" },
                  ]}
                />
              }
            />
          </Group>
        </Section>
      )}
      {taxed.length > 0 && (
        <Section title="Що оподатковується">
          <Group>{taxed.map(sectionRow)}</Group>
        </Section>
      )}
      {free.length > 0 && (
        <Section title="Без податку або вже сплачено" action={<Meta>Отримано</Meta>}>
          <Group>{free.map(freeRow)}</Group>
        </Section>
      )}
      {isMobile && (
        <Actions>
          <ActionButton onClick={() => download.mutate(data.year)} disabled={download.isPending}>
            <HiOutlineArrowDownTray size={20} aria-hidden="true" />
            {download.isPending ? "Готуємо файл…" : "Excel для бухгалтера"}
          </ActionButton>
        </Actions>
      )}
      {section && <LinesSheet section={section} onClose={() => setSection(null)} />}
    </InvestScreen>
  );
}
