import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { HiChevronDown } from "react-icons/hi2";

import { PeriodPicker } from "../../../desktop/PeriodPicker";
import { useIsMobile } from "../../../hooks/useIsMobile";
import { useUserRole } from "../../../hooks/useUserRole";
import { getUsersApi } from "../../../services/apiUsers";
import { AccountsFilterSheet } from "./AccountsFilterSheet";
import { FilterButton, Filters } from "./parts";
import { PeriodSheet } from "./PeriodSheet";
import { periodLabel } from "./statistics";
import type { StatFilters } from "./useStatFilters";

/** Період і рахунки: однаково на головному екрані статистики й на сторінці категорії. */
export function StatFilterBar({ filters }: { filters: StatFilters }) {
  const { period, setPeriod, custom, setCustom, range, accountIds, accountsLabel } = filters;
  const isMobile = useIsMobile();
  const { user } = useUserRole();
  const { data: users = [] } = useQuery({ queryKey: ["users"], queryFn: getUsersApi });
  const [periodOpen, setPeriodOpen] = useState(false);
  const [accountsOpen, setAccountsOpen] = useState(false);

  return (
    <>
      <Filters>
        {isMobile ? (
          <FilterButton
            $active={false}
            aria-pressed={undefined}
            aria-label={`Період: ${periodLabel(period, range)}`}
            onClick={() => setPeriodOpen(true)}
          >
            <span>{periodLabel(period, range)}</span>
            <HiChevronDown size={14} aria-hidden="true" />
          </FilterButton>
        ) : (
          <PeriodPicker period={period} range={range} onPeriod={setPeriod} onCustom={setCustom} />
        )}
        <FilterButton
          $active={false}
          aria-pressed={undefined}
          aria-label={`Рахунки: ${accountsLabel}`}
          onClick={() => setAccountsOpen(true)}
        >
          <span>{accountsLabel}</span>
          <HiChevronDown size={14} aria-hidden="true" />
        </FilterButton>
      </Filters>
      <PeriodSheet
        open={periodOpen}
        onOpenChange={setPeriodOpen}
        period={period}
        custom={custom}
        onPeriod={(key) => (key === "custom" ? setCustom(custom) : setPeriod(key))}
        onCustom={setCustom}
      />
      <AccountsFilterSheet
        open={accountsOpen}
        onOpenChange={setAccountsOpen}
        accounts={filters.accounts}
        users={users}
        meId={user?.id}
        value={accountIds}
        onChange={filters.setAccountIds}
      />
    </>
  );
}
