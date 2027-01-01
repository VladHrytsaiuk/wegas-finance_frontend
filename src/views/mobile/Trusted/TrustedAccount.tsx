import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";

import { useSettings } from "../../../context/SettingsContext";
import type { TransactionListItem } from "../../../hooks/Transactions/useTransactionItem";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { Amount, Group, Row, Section } from "../../../mobile/ui/Group";
import { ScreenState } from "../../../mobile/ui/Loader";
import { useTxRow } from "../../../mobile/ui/useTxRow";
import { getTrustedOperationsApi } from "../../../services/apiTrusted";
import { getCategoriesApi } from "../../../services/apiCategories";
import type { Category } from "../../../types";
import { formatMoney } from "../../../utils/helpers";
import { balanceText, useAmountsHidden } from "../../../utils/privacy";
import { errorText } from "../Settings/family";
import { SettingsScreen } from "../Settings/SettingsScreen";

// Операції довіреного рахунку. Відкрити чи змінити їх не можна, лише прочитати.

function Operation({ tx, categories }: { tx: TransactionListItem; categories: Category[] }) {
  const row = useTxRow({ transaction: tx, categories, accounts: [], hideAccount: true });
  return (
    <Row
      leading={row.tile}
      title={row.title}
      subtitle={[row.kind || row.note, row.day].filter(Boolean).join(" · ")}
      trailing={<Amount $tone={row.tone}>{row.amount}</Amount>}
    />
  );
}

export default function TrustedAccount() {
  useAmountsHidden();
  const { accessId = "", accountId = "" } = useParams();
  const { language } = useSettings();
  const { data: categories = [] } = useQuery({ queryKey: ["categories"], queryFn: getCategoriesApi });
  const { data, isLoading, error, hasNextPage, isFetchingNextPage, fetchNextPage } = useInfiniteQuery({
    queryKey: ["trusted-access", accessId, accountId],
    queryFn: ({ pageParam }) => getTrustedOperationsApi(accessId, accountId, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((sum, page) => sum + page.items.length, 0);
      return last.items.length > 0 && loaded < last.total ? loaded : undefined;
    },
    retry: false,
  });
  const account = data?.pages[0].account;
  const items = data?.pages.flatMap((page) => page.items) ?? [];
  const title = account?.name ?? "Рахунок";
  usePageTitle(title);

  return (
    <SettingsScreen title={title} backLabel="Довірене" backTo={`/settings/trusted/${accessId}`}>
      {!account ? (
        <ScreenState loading={isLoading}>{errorText(error, "Не вдалося завантажити рахунок.")}</ScreenState>
      ) : (
        <>
          <Group>
            <Row title="Залишок" trailing={<Amount>{balanceText(formatMoney(account.balance, account.currency, language))}</Amount>} />
            {account.credit_limit > 0 && <Row title="Кредитний ліміт" trailing={<Amount>{formatMoney(account.credit_limit, account.currency, language)}</Amount>} />}
            {account.card_number && <Row title="Картка" trailing={<Amount>•••• {account.card_number.slice(-4)}</Amount>} />}
          </Group>
          <Section title="Операції">
            {items.length === 0 ? (
              <ScreenState>Операцій ще немає.</ScreenState>
            ) : (
              <Group>
                {items.map((tx) => (
                  <Operation key={tx.id} tx={tx} categories={categories as Category[]} />
                ))}
                {hasNextPage && (
                  <Row
                    onClick={() => fetchNextPage()}
                    disabled={isFetchingNextPage}
                    title={<span style={{ color: "var(--m-accent)" }}>{isFetchingNextPage ? "Завантажуємо…" : "Показати ще"}</span>}
                  />
                )}
              </Group>
            )}
          </Section>
        </>
      )}
    </SettingsScreen>
  );
}
