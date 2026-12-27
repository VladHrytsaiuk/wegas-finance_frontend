import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import styled from "styled-components";
import { HiOutlineCalendarDays, HiXMark } from "react-icons/hi2";

import { usePeriodParam } from "../../../desktop/usePeriodParam";
import { useMoneyScope } from "../../../hooks/useMoneyScope";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { useDebounce } from "../../../hooks/useDebounce";
import { useInfiniteTransactionsData } from "../../../hooks/Transactions/useInfiniteTransactionsData";
import { useSettings } from "../../../context/SettingsContext";
import { getAccountsApi } from "../../../services/apiAccounts";
import { getCategoriesApi } from "../../../services/apiCategories";
import { getInboxPendingCountApi } from "../../../services/apiInbox";
import type { Category } from "../../../types";
import type { TransactionListItem } from "../../../hooks/Transactions/useTransactionItem";
import { useAccountLabel } from "../../../mobile/accountBank";
import { Screen, LargeTitle } from "../../../mobile/ui/Screen";
import { Section, Group, Meta } from "../../../mobile/ui/Group";
import { ScopeSwitch } from "../../../mobile/ui/ScopeSwitch";
import { Segmented } from "../../../mobile/ui/Segmented";
import { SearchField } from "../../../mobile/ui/SearchField";
import { ToTop } from "../../../mobile/ui/ToTop";
import { TxRow } from "../../../mobile/ui/TxRow";
import { Chip, WrapRow } from "../../../mobile/ui/Chips";
import { ScreenState } from "../../../mobile/ui/Loader";
import { Empty, NothingFound } from "../../../mobile/ui/Empty";
import { ReceiptList } from "../Inbox/ReceiptList";
import { PeriodSheet } from "../Statistics/PeriodSheet";
import { periodLabel } from "../Statistics/statistics";
import { signedMoney, useDayGroups } from "./useDayGroups";
import { WaitingOperations } from "./WaitingOperations";
import { CategoryReviewBlock } from "../CategoryReview/CategoryReviewRow";

type Filter = "all" | "expense" | "income" | "inbox";

const Controls = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: -12px;
`;

const Find = styled.div`
  display: flex;
  gap: 8px;

  > label {
    flex: 1;
    min-width: 0;
  }
`;

const DateButton = styled.button<{ $on: boolean }>`
  flex-shrink: 0;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: none;
  border-radius: 12px;
  background: var(--m-field);
  color: ${(p) => (p.$on ? "var(--m-accent)" : "var(--m-label-2)")};
  cursor: pointer;
`;

const Intro = styled.p`
  margin: -12px 0 0;
  font-size: 15px;
  line-height: 1.4;
  color: var(--m-label-2);
`;

const Sentinel = styled.div`
  height: 1px;
`;

function MobileOperations() {
  usePageTitle("Операції");
  const { currency, language } = useSettings();

  const [searchParams, setSearchParams] = useSearchParams();
  const filter = (searchParams.get("filter") as Filter) || "all";
  // Рахунок приходить з екрана рахунку: ?account=<id>
  const accountId = searchParams.get("account") || undefined;
  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next, { replace: true });
  };
  const setFilter = (value: Filter) => setParam("filter", value === "all" ? "" : value);
  const clearAccount = () => setParam("account", "");
  // Період обирають кнопкою біля пошуку, або він приходить з іншого екрана: ?period=month
  const [periodOpen, setPeriodOpen] = useState(false);
  const accountLabel = useAccountLabel();
  const { period, setPeriod, custom, setCustom, range } = usePeriodParam("all");

  const [search, setSearch] = useState(() => searchParams.get("q") ?? "");
  const debouncedSearch = useDebounce(search.trim(), 300);
  // Запит теж в адресі: після перегляду операції повертаємось до тих самих результатів.
  useEffect(() => {
    if ((searchParams.get("q") ?? "") === debouncedSearch) return;
    const next = new URLSearchParams(searchParams);
    if (debouncedSearch) next.set("q", debouncedSearch);
    else next.delete("q");
    setSearchParams(next, { replace: true });
  }, [debouncedSearch, searchParams, setSearchParams]);

  const { data: accounts = [] } = useQuery({
    queryKey: ["accounts"],
    queryFn: getAccountsApi,
  });
  const { data: categories = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: getCategoriesApi,
  });
  const { data: inboxCount = 0 } = useQuery({
    queryKey: ["inbox", "pending-count"],
    queryFn: getInboxPendingCountApi,
    staleTime: 30 * 1000,
  });

  const isInbox = filter === "inbox";
  const { owner } = useMoneyScope();
  const list = useInfiniteTransactionsData({
    owner: accountId ? undefined : owner,
    type: filter === "expense" || filter === "income" ? filter : undefined,
    search: debouncedSearch || undefined,
    account_id: accountId,
    date_from: period === "all" ? undefined : range.from,
    date_to: period === "all" ? undefined : range.to,
  });
  const groups = useDayGroups(list.transactions as TransactionListItem[], accounts);

  // Довантаження, коли низ списку доходить до екрана.
  const sentinelRef = useRef<HTMLDivElement>(null);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = list;
  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || isInbox) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && hasNextPage && !isFetchingNextPage)
          fetchNextPage();
      },
      { rootMargin: "400px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage, isInbox]);

  return (
    <Screen>
      <LargeTitle title="Операції" trailing={isInbox ? undefined : <ScopeSwitch onSwitch={() => accountId && clearAccount()} />} />

      <Controls>
        {!isInbox && (
          <Find>
            <SearchField value={search} onChange={setSearch} label="Пошук операцій" />
            <DateButton
              type="button"
              $on={period !== "all"}
              aria-haspopup="dialog"
              aria-label={period === "all" ? "Обрати дату" : `Обрати дату, зараз: ${periodLabel(period, range)}`}
              onClick={() => setPeriodOpen(true)}
            >
              <HiOutlineCalendarDays size={22} aria-hidden="true" />
            </DateButton>
          </Find>
        )}
        <Segmented
          label="Що показати"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "Усі" },
            { value: "expense", label: "Витрати" },
            { value: "income", label: "Доходи" },
            {
              value: "inbox",
              label: inboxCount > 0 ? `Чеки · ${inboxCount}` : "Чеки",
            },
          ]}
        />
      </Controls>

      {(accountId || period !== "all") && !isInbox && (
        <WrapRow>
          {period !== "all" && (
            <Chip $active aria-pressed={undefined} aria-label={`Прибрати період: ${periodLabel(period, range)}`} onClick={() => setPeriod("all")}>
              {periodLabel(period, range)}
              <HiXMark size={16} aria-hidden="true" />
            </Chip>
          )}
          {accountId && <Chip
            $active
            aria-pressed={undefined}
            aria-label="Прибрати фільтр за рахунком"
            onClick={clearAccount}
          >
            {accountLabel(accounts.find((a) => a.id === accountId) ?? { name: "Рахунок" })}
            <HiXMark size={16} aria-hidden="true" />
          </Chip>}
        </WrapRow>
      )}

      <PeriodSheet
        open={periodOpen}
        onOpenChange={setPeriodOpen}
        period={period}
        custom={custom}
        onPeriod={(key) => (key === "custom" ? setCustom(custom) : setPeriod(key))}
        onCustom={setCustom}
      />

      <WaitingOperations />
      {!isInbox && <CategoryReviewBlock />}

      {isInbox ? (
        <>
          <Intro>
            Чеки з Telegram-бота, фото й файлів. Відкрийте чек, щоб звʼязати
            його з операцією.
          </Intro>
          <ReceiptList />
        </>
      ) : (
        <>
          {groups.map((group) => (
            <Section
              key={group.key}
              caption={group.label}
              action={
                group.total !== 0 ? (
                  <Meta>{signedMoney(group.total, currency, language)}</Meta>
                ) : undefined
              }
            >
              <Group>
                {group.items.map((tx) => (
                  <TxRow
                    key={tx.id}
                    transaction={tx}
                    categories={categories as Category[]}
                    accounts={accounts}
                    subtitle={tx.displaySubtitle}
                    showTime
                  />
                ))}
              </Group>
            </Section>
          ))}
{list.isLoading && <ScreenState loading />}
          {!list.isLoading && groups.length === 0 && (
            debouncedSearch || accountId || period !== "all" || filter !== "all" ? (
              <NothingFound title={debouncedSearch ? undefined : "Таких операцій поки немає"} />
            ) : (
              <Empty pose="moneta" title="Операцій поки немає">
                Додайте першу кнопкою «+» унизу: витрату, дохід, переказ або борг.
              </Empty>
            )
          )}
          <Sentinel ref={sentinelRef} />
        </>
      )}
      <ToTop />
    </Screen>
  );
}

export default MobileOperations;
