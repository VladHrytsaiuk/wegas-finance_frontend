import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { HiPlus } from "react-icons/hi2";
import styled from "styled-components";

import { useSettings } from "../../../context/SettingsContext";
import { useExchangeRates } from "../../../hooks/useExchangeRates";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { TemplateTile } from "../../../mobile/templateTile";
import { Empty } from "../../../mobile/ui/Empty";
import { Amount, Group, Row, Section } from "../../../mobile/ui/Group";
import { ScreenState } from "../../../mobile/ui/Loader";
import { NavBar, NavButton } from "../../../mobile/ui/NavBar";
import { Body, Page, ProgressBar } from "../../../mobile/ui/Page";
import { LargeTitle } from "../../../mobile/ui/Screen";
import { getLoansApi, type Loan } from "../../../services/apiLoans";
import { formatMoney } from "../../../utils/helpers";
import { dayText } from "./loans";
import { LoanSheet } from "./LoanSheet";

const Sub = styled.span`
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 4px;
  white-space: normal;
`;

export default function MobileLoans() {
  usePageTitle("Кредити");
  const navigate = useNavigate();
  const { currency, language } = useSettings();
  const { convert } = useExchangeRates();
  const [adding, setAdding] = useState(false);
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ["loans"], queryFn: getLoansApi });
  const loans = data ?? [];
  const open = loans.filter((l) => !l.closed);
  const closed = loans.filter((l) => l.closed);
  const money = (minor: number, code: string) => formatMoney(minor, code, language, false);
  const sum = (pick: (l: Loan) => number) => open.reduce((all, l) => all + (convert(pick(l), l.currency, currency) ?? 0), 0);

  const row = (l: Loan) => (
    <Row
      key={l.id}
      to={`/loans/${l.id}`}
      leading={<TemplateTile template={{ ...l, title: l.name }} size={40} />}
      title={l.name}
      subtitle={
        l.closed ? (
          "Сплачено"
        ) : (
          <Sub>
            <ProgressBar pct={(l.paid / Math.max(l.total, 1)) * 100} />
            <span>
              {money(l.next_payment, l.currency)}, {dayText(l.next_date)}
            </span>
          </Sub>
        )
      }
      trailing={!l.closed && <Amount>{money(l.left, l.currency)}</Amount>}
      chevron
    />
  );

  return (
    <Page>
      <NavBar
        backLabel="Ще"
        onBack={() => navigate("/more")}
        trailing={
          data && (
            <NavButton type="button" aria-label="Новий кредит" onClick={() => setAdding(true)}>
              <HiPlus size={24} aria-hidden="true" />
            </NavButton>
          )
        }
      />
      <Body>
        <LargeTitle title="Кредити" />
        {isLoading ? (
          <ScreenState loading />
        ) : isError ? (
          <Empty pose="pomylka" title="Не вдалося завантажити кредити" action={{ label: "Повторити", onClick: () => void refetch() }}>
            Перевірте звʼязок і спробуйте ще раз.
          </Empty>
        ) : !data ? (
          <Empty pose="borh" title="Кредити скоро будуть">
            Сервер ще на старій версії. Після оновлення розділ запрацює сам.
          </Empty>
        ) : loans.length === 0 ? (
          <Empty pose="borhiv-nema" title="Кредитів немає" action={{ label: "Додати кредит", onClick: () => setAdding(true) }}>
            Додайте кредит чи розстрочку, і тут буде графік, переплата й користь від дострокового погашення.
          </Empty>
        ) : (
          <>
            {open.length > 1 && (
              <Group>
                <Row title="Залишок боргу" trailing={<Amount>{money(sum((l) => l.left), currency)}</Amount>} />
                <Row title="Платежі на місяць" trailing={<Amount>{money(sum((l) => l.next_payment), currency)}</Amount>} />
              </Group>
            )}
            {open.length > 0 && <Group>{open.map(row)}</Group>}
            {closed.length > 0 && (
              <Section title="Сплачені">
                <Group>{closed.map(row)}</Group>
              </Section>
            )}
          </>
        )}
      </Body>
      {adding && <LoanSheet onClose={() => setAdding(false)} onSaved={(l) => navigate(`/loans/${l.id}`)} />}
    </Page>
  );
}
