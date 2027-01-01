import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import styled from "styled-components";

import { useSettings } from "../../../context/SettingsContext";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { useUserRole } from "../../../hooks/useUserRole";
import { AccountTile } from "../../../mobile/accountTile";
import { TemplateTile } from "../../../mobile/templateTile";
import { Footnote } from "../../../mobile/ui/Field";
import { Amount, Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { ScreenState } from "../../../mobile/ui/Loader";
import { getTrustedViewApi } from "../../../services/apiTrusted";
import { getUsersApi } from "../../../services/apiUsers";
import { formatMoney } from "../../../utils/helpers";
import { balanceText, useAmountsHidden } from "../../../utils/privacy";
import { ACCOUNT_KIND, amountHeld, exact, money, PAYOUT_NAME, shortDay } from "../Invest/format";
import { ClassTile, InvestAccountTile, OperationTile } from "../Invest/parts";
import { dayText } from "../Loans/loans";
import { errorText } from "../Settings/family";
import { SettingsScreen } from "../Settings/SettingsScreen";

// Те, що довірив власник. Тут нічого не можна змінити, тож і рядки інвестицій нікуди не ведуть.

const NoteText = styled.p`
  margin: 0;
  font-size: 17px;
  line-height: 1.5;
  white-space: pre-line;
  overflow-wrap: anywhere;
`;

export default function TrustedView() {
  useAmountsHidden();
  const { accessId = "" } = useParams();
  const { language } = useSettings();
  const { user: me } = useUserRole();
  const { data, isLoading, error } = useQuery({ queryKey: ["trusted-access", accessId], queryFn: () => getTrustedViewApi(accessId), retry: false });
  const { data: users = [] } = useQuery({ queryKey: ["users"], queryFn: getUsersApi });
  const own = !!data && data.owner_id === me?.id;
  const title = own ? "Що буде видно" : (data && users.find((u) => u.id === data.owner_id)?.name) || "Довірене";
  usePageTitle(title);

  const back = { backLabel: "Довірений доступ", backTo: "/settings/trusted" };
  if (!data) {
    return (
      <SettingsScreen title={title} {...back}>
        <ScreenState loading={isLoading}>{errorText(error, "Не вдалося завантажити довірене.")}</ScreenState>
      </SettingsScreen>
    );
  }

  const { invest, accounts, loans } = data;
  const empty = !data.note && !invest?.accounts.length && !accounts?.length && !loans?.length;
  return (
    <SettingsScreen title={title} {...back}>
      {data.note && (
        <Section title="Записка">
          <NoteText>{data.note}</NoteText>
        </Section>
      )}

      {invest && invest.accounts.length > 0 && (
        <Section title="Інвестиції" action={<Amount>{money(invest.value, invest.currency)}</Amount>}>
          {invest.accounts.map((a) => (
            <Group key={a.id}>
              <Row
                leading={<InvestAccountTile account={a} />}
                title={a.name}
                wrapSubtitle
                subtitle={
                  <>
                    {[ACCOUNT_KIND[a.kind], a.institution !== a.name && a.institution].filter(Boolean).join(", ")}
                    {a.note && (
                      <>
                        <br />
                        {a.note}
                      </>
                    )}
                  </>
                }
                trailing={<Amount>{money(a.value, invest.currency)}</Amount>}
              />
              {(a.holdings ?? []).map((h) => (
                <Row
                  key={h.instrument_id || h.currency}
                  leading={<ClassTile type={h.class} />}
                  title={h.name}
                  subtitle={amountHeld(h)}
                  trailing={<Amount>{money(h.value, invest.currency)}</Amount>}
                />
              ))}
            </Group>
          ))}
        </Section>
      )}

      {invest && invest.payouts.length > 0 && (
        <Section title="Найближчі виплати">
          <Group>
            {invest.payouts.map((p) => (
              <Row
                key={p.id}
                leading={<OperationTile type={p.kind} />}
                title={p.name}
                subtitle={`${PAYOUT_NAME[p.kind]}, ${shortDay(p.date)}`}
                trailing={<Amount>{balanceText(exact(p.amount, p.currency))}</Amount>}
              />
            ))}
          </Group>
        </Section>
      )}

      {accounts && accounts.length > 0 && (
        <Section title="Закриті рахунки">
          <Group>
            {accounts.map((a) => (
              <Row
                key={a.id}
                to={`/settings/trusted/${accessId}/${a.id}`}
                leading={<AccountTile account={a} />}
                title={a.name}
                subtitle={a.is_archived ? "В архіві" : undefined}
                trailing={<Amount>{balanceText(formatMoney(a.balance, a.currency, language))}</Amount>}
                chevron
              />
            ))}
          </Group>
        </Section>
      )}

      {loans && loans.length > 0 && (
        <Section title="Кредити">
          <Group>
            {loans.map((l) => (
              <Row
                key={l.id}
                leading={<TemplateTile template={{ title: l.name }} size={40} />}
                title={l.name}
                subtitle={l.next_date ? `${balanceText(formatMoney(l.next_payment, l.currency, language))}, ${dayText(l.next_date)}` : undefined}
                trailing={
                  <>
                    <Amount>{balanceText(formatMoney(l.left, l.currency, language))}</Amount>
                    <Meta>лишилось</Meta>
                  </>
                }
              />
            ))}
          </Group>
        </Section>
      )}

      {empty && <ScreenState>Тут поки нічого показати.</ScreenState>}
      {!own && <Footnote>Це лише перегляд. Змінити щось може тільки власник.</Footnote>}
    </SettingsScreen>
  );
}
