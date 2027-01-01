import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import styled from "styled-components";

import { useBanks } from "../../../hooks/useBanks";
import { useExchangeRates } from "../../../hooks/useExchangeRates";
import { useIsMobile } from "../../../hooks/useIsMobile";
import { useMoneyScope } from "../../../hooks/useMoneyScope";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { useUserRole } from "../../../hooks/useUserRole";
import { useSettings } from "../../../context/SettingsContext";
import { getAccountsApi, type Account } from "../../../services/apiAccounts";
import { getGoalsApi } from "../../../services/apiGoals";
import { getMeApi, getUsersApi } from "../../../services/apiUsers";
import { HiPlus } from "react-icons/hi2";
import { statsService } from "../../../services/apiStats";
import { formatMoney } from "../../../utils/helpers";
import { balanceText, useAmountsHidden } from "../../../utils/privacy";
import { NavButton } from "../../../mobile/ui/NavBar";
import { Screen, LargeTitle } from "../../../mobile/ui/Screen";
import { sortAccountsByPreferredOrder } from "../../../utils/accountSorting";
import { AccountSheet } from "../Accounts/AccountSheet";
import { AccountsOrderSheet } from "./AccountsOrderSheet";
import { Section, Group, Row, Amount, Meta } from "../../../mobile/ui/Group";
import { ScopeSwitch } from "../../../mobile/ui/ScopeSwitch";
import { SearchField } from "../../../mobile/ui/SearchField";
import { ScreenState } from "../../../mobile/ui/Loader";
import { HideAmounts } from "../../../mobile/ui/HideAmounts";
import { Empty, NothingFound } from "../../../mobile/ui/Empty";
import { ProgressBar, SortButton } from "../../../mobile/ui/Page";
import { AccountTile } from "../../../mobile/accountTile";
import { findBank } from "../../../mobile/bankLogo";
import { ACCESS_NOTE } from "../Accounts/access";
import { ACCOUNT_SECTIONS, accountSection } from "../../../mobile/accountSection";

const HeadActions = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
`;

const TotalLine = styled.span`
  display: flex;
  align-items: center;
  font-size: 15px;
  color: var(--m-label-2);

  /* На телефоні поруч із заголовком стоїть перемикач, тож сума — окремим рядком під ним. */
  @media (max-width: 767px) {
    margin-top: -16px;
  }
`;

const SubtitleStack = styled.span`
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 4px;
  white-space: normal;
`;

function MobileAccountsList() {
  usePageTitle("Рахунки");
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const [ordering, setOrdering] = useState(false);
  const [showArchive, setShowArchive] = useState(false);
  useAmountsHidden();
  const { user } = useUserRole();
  const { currency, language } = useSettings();
  const { convert } = useExchangeRates();

  const { owner, person } = useMoneyScope();

  const { data: accounts = [], isLoading, isSuccess } = useQuery({ queryKey: ["accounts"], queryFn: getAccountsApi });
  const { data: goals = [] } = useQuery({ queryKey: ["goals"], queryFn: getGoalsApi });
  const { data: members = [] } = useQuery({ queryKey: ["users"], queryFn: getUsersApi });
  const { data: balance } = useQuery({
    queryKey: ["stats", "balance", owner ?? "", currency],
    queryFn: () => statsService.getDashboard({ from: 0, to: 0, accountIds: [], currency, owner }),
  });

  const { data: me } = useQuery({ queryKey: ["me"], queryFn: getMeApi });
  const orderIds = useMemo(() => {
    try {
      const parsed = me?.mobile_accounts_order ? JSON.parse(me.mobile_accounts_order) : [];
      return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
    } catch {
      return [];
    }
  }, [me?.mobile_accounts_order]);
  const ordered = useMemo(() => sortAccountsByPreferredOrder(accounts, orderIds), [accounts, orderIds]);

  // На ПК один пошук замість шести старих фільтрів: назва, банк, валюта, власник, цифри картки.
  const isMobile = useIsMobile();
  const [query, setQuery] = useState("");
  const banks = useBanks();
  const total = accounts.filter((a) => !a.is_group && !a.is_archived).length;

  // «Разом» — усі рахунки цього екрана. Сума з Огляду не містить тих, які там вимкнули,
  // тож додаємо їх: коли ввімкнено всі, обидва екрани показують одне й те саме до копійки.
  const everything =
    balance &&
    accounts
      .filter((a) => a.out_of_total && !a.is_group && !a.is_archived && (!owner || a.user_id === owner))
      .reduce((sum, a) => sum + (convert(a.balance, a.currency, currency) ?? 0), balance.total_balance);

  const { sections, archived } = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const visible = ordered.filter((a) => {
      if (a.is_group || (owner && a.user_id !== owner)) return false;
      if (words.length === 0) return true;
      const text = [a.name, a.bank_name, findBank(banks, a.bank_name)?.name, a.currency, a.card_number, members.find((m) => m.id === a.user_id)?.name]
        .join(" ")
        .toLowerCase();
      return words.every((w) => text.includes(w));
    });
    return {
      sections: ACCOUNT_SECTIONS.map((section) => ({
        ...section,
        accounts: visible.filter((a) => !a.is_archived && accountSection(a) === section.key),
      })).filter((section) => section.accounts.length > 0),
      archived: visible.filter((a) => a.is_archived),
    };
  }, [ordered, query, members, owner, banks]);

  // Порядок зберігаємо для всіх рахунків, навіть коли на екрані лише свої.
  const everyAccount = ACCOUNT_SECTIONS.flatMap((s) => ordered.filter((a) => !a.is_group && !a.is_archived && accountSection(a) === s.key));

  // Міняти місцями можна лише рахунки однієї групи.
  const canReorder = ACCOUNT_SECTIONS.some((s) => everyAccount.filter((a) => accountSection(a) === s.key).length > 1);

  const subtitleFor = (account: Account) => {
    const parts: string[] = [];
    if (account.card_number) parts.push(`•• ${account.card_number.slice(-4)}`);
    if (account.is_synced) parts.push("синхронізується");
    if (account.out_of_total && !account.is_archived) parts.push("не в сумі на Огляді");
    if (account.visibility && !account.closed) parts.push(ACCESS_NOTE[account.visibility]);
    // Рахунок іншого члена сім'ї — підписуємо, чий він.
    if (account.user_id && user?.id && account.user_id !== user.id) {
      const owner = members.find((m) => m.id === account.user_id);
      if (owner) parts.push(owner.name);
    }
    return parts.join(" · ");
  };

  const goalFor = (account: Account) => {
    const goal = goals.find((g) => g.id === account.goal_id);
    if (!goal || goal.target_amount <= 0) return null;
    const pct = Math.min(100, Math.round((goal.current_amount / goal.target_amount) * 100));
    // Скільки вже є, видно праворуч як баланс — тут лише частка й мета.
    const progress = `${pct}% з ${balanceText(formatMoney(goal.target_amount, goal.currency, language, false))}`;
    // Назву цілі показуємо, лише коли вона не збігається з назвою рахунку.
    return { pct, text: goal.name === account.name ? progress : `${goal.name}, ${progress}` };
  };

  const accountRow = (account: Account) => {
    const goal = goalFor(account);
    const subtitle = subtitleFor(account);
    return (
      <Row
        key={account.id}
        to={`/accounts/${account.id}`}
        leading={
          <AccountTile account={account} />
        }
        title={account.name}
        subtitle={
          goal ? (
            <SubtitleStack>
              <ProgressBar pct={goal.pct} height={4} />
              <span>{goal.text}</span>
            </SubtitleStack>
          ) : (
            subtitle || undefined
          )
        }
        trailing={
          <>
            <Amount>{balanceText(formatMoney(account.balance, account.currency, language))}</Amount>
            {account.currency !== currency && convert(account.balance, account.currency, currency) !== undefined && (
              <Meta>≈ {balanceText(formatMoney(convert(account.balance, account.currency, currency)!, currency, language, false))}</Meta>
            )}
          </>
        }
      />
    );
  };

  const totalLine = everything !== undefined && total > 0 && (
    <TotalLine>
      Разом {balanceText(formatMoney(everything, currency, language))}
      <HideAmounts />
    </TotalLine>
  );

  return (
    <Screen>
      <LargeTitle
        title="Рахунки"
        subtitle={isMobile ? undefined : totalLine}
        trailing={
          <HeadActions>
            {isMobile && <ScopeSwitch />}
            <NavButton type="button" aria-label="Додати рахунок" onClick={() => setCreating(true)}>
              <HiPlus size={26} />
            </NavButton>
          </HeadActions>
        }
      />
      {isMobile && totalLine}
      {!isMobile && <ScopeSwitch />}

      {!isMobile && total > 6 && (
        <SearchField value={query} onChange={setQuery} label="Пошук рахунків" placeholder="Назва, банк, валюта, власник…" />
      )}
      {total > 0 && sections.length === 0 && !(query && archived.length > 0) && (
        query ? <NothingFound /> : <Empty pose="moneta">{person ? `${person.name}: рахунків ще немає.` : "Своїх рахунків у вас ще немає. Рахунки родини — у «Сімʼя»."}</Empty>
      )}

      {sections.map((section, i) => (
        <Section
          key={section.key}
          caption={section.caption}
          action={i === 0 && !query && canReorder ? <SortButton onClick={() => setOrdering(true)}>Змінити порядок</SortButton> : undefined}
        >
          <Group>
            {section.accounts.map(accountRow)}
          </Group>
        </Section>
      ))}

      {/* Згорнуто: архів для того, щоб не муляв очі. Пошук його розгортає. */}
      {archived.length > 0 && (
        <Group>
          <Row title="В архіві" trailing={<Meta>{archived.length}</Meta>} expanded={showArchive || !!query} onClick={() => setShowArchive(!showArchive)} />
          {(showArchive || !!query) && archived.map(accountRow)}
        </Group>
      )}

      {isLoading && <ScreenState loading />}
      {isSuccess && total === 0 && (
        <>
          <Empty pose="moneta" title="Де лежать гроші?" action={{ label: "Додати рахунок", onClick: () => setCreating(true) }}>
            Тут будуть ваші картки, готівка й заощадження. Додайте перший рахунок, щоб записувати операції.
          </Empty>
        </>
      )}
      {creating && (
        <AccountSheet open={creating} onOpenChange={(open) => !open && setCreating(false)} onCreated={(created) => navigate(`/accounts/${created.id}`)} />
      )}
      {ordering && (
        <AccountsOrderSheet open={ordering} onOpenChange={(open) => !open && setOrdering(false)} accounts={everyAccount} />
      )}
    </Screen>
  );
}

export default MobileAccountsList;
