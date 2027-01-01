import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import styled from "styled-components";

import { useSettings } from "../../../context/SettingsContext";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { useTemplates } from "../../../hooks/useTemplates";
import { TemplateTile } from "../../../mobile/templateTile";
import { ConfirmSheet } from "../../../mobile/ui/ConfirmSheet";
import { Footnote } from "../../../mobile/ui/Field";
import { Amount, Group, Row, Section } from "../../../mobile/ui/Group";
import { ScreenState } from "../../../mobile/ui/Loader";
import { MoreMenu } from "../../../mobile/ui/MoreMenu";
import { deleteIcon, editIcon } from "../../../mobile/ui/menuIcons";
import { NavBar } from "../../../mobile/ui/NavBar";
import { ActionButton, Actions, Body, DetailHero, Page, ProgressBar } from "../../../mobile/ui/Page";
import { getAccountsApi } from "../../../services/apiAccounts";
import { cancelEarlyApi, deleteLoanApi, getLoanApi, type LoanEarly } from "../../../services/apiLoans";
import { formatMoney } from "../../../utils/helpers";
import { AddSheet } from "../AddSheet/AddSheet";
import { initialFromTemplate } from "../Templates/templates";
import { EarlySheet } from "./EarlySheet";
import { LoanSheet } from "./LoanSheet";
import { dayText, loanError, useLoanRefresh } from "./loans";

// Один кредит: залишок, черговий платіж, переплата й графік.

const Progress = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const MoreLabel = styled.span`
  color: var(--m-accent);
`;

const SHOWN = 6;

export default function MobileLoan() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const refresh = useLoanRefresh();
  const { language } = useSettings();
  const { data: loan, isLoading } = useQuery({ queryKey: ["loans", id], queryFn: () => getLoanApi(id), retry: false });
  const { data: accounts = [] } = useQuery({ queryKey: ["accounts"], queryFn: getAccountsApi });
  const { templates } = useTemplates();
  const [sheet, setSheet] = useState<"edit" | "early" | "pay" | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [undoing, setUndoing] = useState<LoanEarly | null>(null);
  usePageTitle(loan?.name ?? "Кредит");

  const remove = useMutation({
    mutationFn: () => deleteLoanApi(id),
    onSuccess: async () => {
      navigate("/loans", { replace: true });
      queryClient.removeQueries({ queryKey: ["loans", id] });
      await refresh();
      toast.success("Кредит у кошику");
    },
    onError: () => toast.error("Не вдалося видалити кредит"),
  });
  const cancel = useMutation({
    mutationFn: (early: LoanEarly) => cancelEarlyApi(id, early.id),
    onSuccess: async () => {
      await refresh();
      toast.success("Погашення прибрано з графіка");
    },
    onError: (error) => toast.error(loanError(error, "Не вдалося прибрати погашення")),
  });

  if (!loan) {
    return (
      <Page>
        <NavBar backLabel="Кредити" onBack={() => navigate("/loans")} />
        <ScreenState detail loading={isLoading}>
          Такого кредиту немає
        </ScreenState>
      </Page>
    );
  }

  const money = (minor: number, cents = true) => formatMoney(minor, loan.currency, language, cents);
  const account = accounts.find((a) => a.id === loan.account_id);
  const template = templates.find((t) => t.id === loan.template_id);
  const rows = (loan.rows ?? []).slice(loan.paid);
  const paidRows = (loan.rows ?? []).slice(0, loan.paid);
  const shown = showAll ? [...paidRows, ...rows] : rows.slice(0, SHOWN);
  // Банк запише платіж сам, а «записувати самому» не чекає на людину.
  const canPay = !loan.closed && !!template && !loan.auto && !account?.is_synced;

  return (
    <Page>
      <NavBar
        backLabel="Кредити"
        onBack={() => navigate("/loans")}
        trailing={
          <MoreMenu
            label="Дії з кредитом"
            disabled={remove.isPending}
            actions={[
              { label: "Змінити", icon: editIcon, onSelect: () => setSheet("edit") },
              {
                label: "Видалити кредит",
                icon: deleteIcon,
                destructive: true,
                confirm: `Видалити «${loan.name}» разом із його регулярним платежем? Записані операції залишаться, а кредит можна буде повернути з кошика.`,
                onSelect: () => remove.mutate(),
              },
            ]}
          />
        }
      />
      <Body>
        <DetailHero
          tile={<TemplateTile template={{ ...loan, title: loan.name }} size={48} />}
          title={loan.name}
          meta={loan.closed ? "Сплачено" : "Залишок боргу"}
          amount={money(loan.closed ? loan.principal : loan.left)}
          tone={loan.closed ? "muted" : "default"}
          note={
            <Progress>
              <ProgressBar pct={loan.closed ? 100 : (loan.paid / Math.max(loan.total, 1)) * 100} height={8} />
              <span>
                Сплачено {loan.paid} з {loan.total}
              </span>
            </Progress>
          }
        />

        {!loan.closed && (
          <Actions>
            {canPay && (
              <ActionButton $primary onClick={() => setSheet("pay")}>
                Записати платіж
              </ActionButton>
            )}
            <ActionButton onClick={() => setSheet("early")}>Погасити достроково</ActionButton>
          </Actions>
        )}

        <Group>
          {!loan.closed && <Row title="Черговий платіж" subtitle={[dayText(loan.next_date), loan.auto && "запишеться сам"].filter(Boolean).join(", ")} trailing={<Amount>{money(loan.next_payment)}</Amount>} />}
          {!loan.closed && <Row title="Ще віддати" subtitle={`До ${dayText(loan.end_date)}, з відсотками й комісіями`} wrapSubtitle trailing={<Amount>{money(loan.left_pay)}</Amount>} />}
          <Row title="Переплата" subtitle={`Понад ${money(loan.principal, false)} за весь строк`} wrapSubtitle trailing={<Amount>{money(loan.cost)}</Amount>} />
          {loan.saved > 0 && <Row title="Заощаджено" subtitle="Завдяки достроковим погашенням" wrapSubtitle trailing={<Amount $tone="income">{money(loan.saved)}</Amount>} />}
        </Group>

        {loan.early.length > 0 && (
          <Section title="Дострокові погашення">
            <Group>
              {loan.early.map((e) => (
                <Row
                  key={e.id}
                  onClick={() => setUndoing(e)}
                  title={dayText(e.date)}
                  subtitle={e.effect === "term" ? "Скоротило строк" : "Зменшило платіж"}
                  trailing={<Amount>{money(e.amount)}</Amount>}
                />
              ))}
            </Group>
          </Section>
        )}

        {(loan.rows ?? []).length > 0 && (
          <Section title="Графік">
            <Group>
              {shown.map((r) => (
                <Row
                  key={r.n}
                  title={dayText(r.date)}
                  subtitle={r.n <= loan.paid ? "Сплачено" : [`борг ${money(r.principal)}`, r.interest > 0 && `відсотки ${money(r.interest)}`, r.fee > 0 && `комісія ${money(r.fee)}`].filter(Boolean).join(", ")}
                  wrapSubtitle
                  trailing={<Amount $tone={r.n <= loan.paid ? "muted" : "default"}>{money(r.payment)}</Amount>}
                />
              ))}
              {(loan.rows ?? []).length > shown.length || showAll ? (
                <Row onClick={() => setShowAll((v) => !v)} title={<MoreLabel>{showAll ? "Згорнути" : `Увесь графік, ${loan.total}`}</MoreLabel>} />
              ) : null}
            </Group>
            <Footnote>Банк рахує за днями, тож його суми можуть відрізнятися на кілька гривень.</Footnote>
          </Section>
        )}
      </Body>

      {sheet === "edit" && <LoanSheet loan={loan} onClose={() => setSheet(null)} />}
      {sheet === "early" && <EarlySheet loan={loan} synced={!!account?.is_synced} onClose={() => setSheet(null)} />}
      {sheet === "pay" && template && (
        <AddSheet
          open
          onOpenChange={(open) => {
            if (open) return;
            setSheet(null);
            void queryClient.invalidateQueries({ queryKey: ["loans"] });
          }}
          onUpload={() => undefined}
          prefill={initialFromTemplate(template)}
          title={template.title}
        />
      )}
      <ConfirmSheet
        open={!!undoing}
        onOpenChange={(open) => !open && setUndoing(null)}
        message="Прибрати це погашення з графіка? Записана операція залишиться."
        actions={[{ label: "Прибрати", destructive: true, onSelect: () => undoing && cancel.mutate(undoing) }]}
      />
    </Page>
  );
}
