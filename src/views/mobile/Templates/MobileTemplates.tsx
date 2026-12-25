import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { HiArrowsRightLeft, HiOutlineForward, HiPlus } from "react-icons/hi2";
import styled from "styled-components";

import { useSettings } from "../../../context/SettingsContext";
import { Block, Column, Columns } from "../../../desktop/Board";
import { QuietButton } from "../../../desktop/QuietButton";
import { useExchangeRates } from "../../../hooks/useExchangeRates";
import { useIsMobile } from "../../../hooks/useIsMobile";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { useTemplateActions, useTemplates } from "../../../hooks/useTemplates";
import { categoryLabel } from "../../../mobile/categoryLabel";
import { Empty } from "../../../mobile/ui/Empty";
import { Amount, Group, Row, Section } from "../../../mobile/ui/Group";
import { ScreenState } from "../../../mobile/ui/Loader";
import { MoreMenu } from "../../../mobile/ui/MoreMenu";
import { deleteIcon, editIcon } from "../../../mobile/ui/menuIcons";
import { NavBar, NavButton } from "../../../mobile/ui/NavBar";
import { Body, MoneyText, Page } from "../../../mobile/ui/Page";
import { RowLine } from "../../../mobile/ui/RowLine";
import { LargeTitle } from "../../../mobile/ui/Screen";
import { Tile } from "../../../mobile/ui/Tile";
import { useUrlState } from "../../../mobile/useUrlState";
import { getAccountsApi } from "../../../services/apiAccounts";
import { getCategoriesApi } from "../../../services/apiCategories";
import type { OperationTemplate } from "../../../services/apiTemplates";
import type { Category } from "../../../types";
import { formatMoney } from "../../../utils/helpers";
import { AddSheet } from "../AddSheet/AddSheet";
import { TemplateSheet } from "./TemplateSheet";
import { initialFromTemplate, monthlyAmount, nextDateText, templateRepeatLabel } from "./templates";

// Шаблони: дотик відкриває готову операцію, лишається зберегти. Регулярні
// платежі стоять першими, за датою.

const Total = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 15px;
  color: var(--m-label-2);
  font-variant-numeric: tabular-nums;

  strong {
    font-size: 34px;
    line-height: 1.1;
    font-weight: 650;
    letter-spacing: -0.03em;
    color: var(--m-label);
  }

  small {
    font-size: 0.6em;
    color: var(--m-label-2);
  }
`;

const Warn = styled.span`
  color: var(--m-warn);
`;

export default function MobileTemplates() {
  usePageTitle("Шаблони");
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { currency, language } = useSettings();
  const { convert } = useExchangeRates();
  const { templates, isLoading, isSuccess } = useTemplates();
  const { skip, remove } = useTemplateActions();
  const { data: accounts = [] } = useQuery({ queryKey: ["accounts"], queryFn: getAccountsApi });
  const { data: categories = [] } = useQuery({ queryKey: ["categories"], queryFn: getCategoriesApi });
  // Відкрите — в адресі: сюди ведуть нагадування.
  const [use, setUse] = useUrlState<string>("use", "");
  const [edit, setEdit] = useUrlState<string>("edit", "");

  const regular = templates.filter((t) => t.repeat);
  const single = templates.filter((t) => !t.repeat);
  const monthly = regular.reduce(
    (sum, t) => sum + (convert(monthlyAmount(t), accounts.find((a) => a.id === t.account_id)?.currency ?? currency, currency) ?? 0),
    0,
  );
  const using = templates.find((t) => t.id === use);
  const editing = templates.find((t) => t.id === edit);

  const row = (t: OperationTemplate) => {
    const account = accounts.find((a) => a.id === t.account_id);
    const category = (categories as Category[]).find((c) => c.id === t.category_id);
    const where = [t.type === "transfer" ? accounts.find((a) => a.id === t.target_account_id)?.name : categoryLabel(categories as Category[], t.category_id), account?.name].filter(Boolean);
    const when = t.repeat && `${templateRepeatLabel(t.repeat)}, ${nextDateText(t.next_date)}${t.auto ? ", запишеться сама" : ""}`;
    return (
      <RowLine key={t.id}>
        <Row
          // Операції такої картки завантажує банк: записувати нічого, можна лише змінити.
          onClick={() => (account?.is_synced ? setEdit(t.id) : setUse(t.id))}
          leading={t.type === "transfer" ? <Tile icon={<HiArrowsRightLeft size={20} />} /> : <Tile iconName={category?.icon} color={category?.color} />}
          title={t.title}
          subtitle={t.auto_error ? <Warn>{t.auto_error}</Warn> : when || where.join(", ")}
          wrapSubtitle
          trailing={t.amount > 0 && <Amount $tone={t.type === "income" ? "income" : "default"}>{formatMoney(t.amount, account?.currency ?? currency, language, t.amount % 100 !== 0)}</Amount>}
        />
        <MoreMenu
          label={`Дії: ${t.title}`}
          actions={[
            { label: "Змінити", icon: editIcon, onSelect: () => setEdit(t.id) },
            ...(t.repeat ? [{ label: "Пропустити цей раз", icon: <HiOutlineForward size={20} aria-hidden="true" />, onSelect: () => skip.mutate(t) }] : []),
            {
              label: "Видалити шаблон",
              icon: deleteIcon,
              destructive: true,
              confirm: `Видалити «${t.title}»? Уже записані операції залишаться.`,
              onSelect: () => remove.mutate(t),
            },
          ]}
        />
      </RowLine>
    );
  };

  const total = monthly > 0 && (
    <Total>
      <span>Регулярні витрати на місяць</span>
      <strong>
        <MoneyText value={formatMoney(monthly, currency, language, false)} />
      </strong>
    </Total>
  );
  const lists = (
    <>
      {isLoading && <ScreenState loading>Завантаження…</ScreenState>}
      {regular.length > 0 && (
        <Section title="Регулярні">
          <Group>{regular.map(row)}</Group>
        </Section>
      )}
      {single.length > 0 && (
        <Section title="Без розкладу">
          <Group>{single.map(row)}</Group>
        </Section>
      )}
      {isSuccess && templates.length === 0 && (
        <Empty pose="shablony" title="Шаблонів ще немає" action={{ label: "Новий шаблон", onClick: () => setEdit("new") }}>
          Збережіть те, що повторюється: оренду, інтернет, каву. Далі операція записується одним дотиком, а регулярний платіж нагадає про себе або запишеться сам.
        </Empty>
      )}
    </>
  );

  return (
    <Page>
      {isMobile ? (
        <>
          <NavBar
            backLabel="Ще"
            onBack={() => navigate("/more")}
            trailing={
              <NavButton type="button" aria-label="Новий шаблон" onClick={() => setEdit("new")}>
                <HiPlus size={24} aria-hidden="true" />
              </NavButton>
            }
          />
          <Body>
            <LargeTitle title="Шаблони" />
            {total}
            {lists}
          </Body>
        </>
      ) : (
        <Columns>
          <Column style={{ gridColumn: "1 / -1" }}>
            <Block>
              <LargeTitle
                title="Шаблони"
                trailing={
                  <QuietButton onClick={() => setEdit("new")}>
                    <HiPlus size={18} aria-hidden="true" />
                    Новий шаблон
                  </QuietButton>
                }
              />
              {total}
              {lists}
            </Block>
          </Column>
        </Columns>
      )}

      {using && (
        <AddSheet
          key={using.id}
          open
          onOpenChange={(open) => !open && setUse("")}
          onUpload={() => undefined}
          prefill={initialFromTemplate(using)}
          title={using.title}
        />
      )}
      {(editing || edit === "new") && <TemplateSheet key={edit} template={editing} onClose={() => setEdit("")} />}
    </Page>
  );
}
