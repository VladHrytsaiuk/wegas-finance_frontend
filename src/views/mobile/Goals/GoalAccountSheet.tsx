import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { HiPlus } from "react-icons/hi2";
import toast from "react-hot-toast";

import { useSettings } from "../../../context/SettingsContext";
import { createAccountApi, getAccountsApi } from "../../../services/apiAccounts";
import { linkAccountToGoalApi } from "../../../services/apiGoals";
import { getStorageTypesApi } from "../../../services/apiStorageTypes";
import type { Goal } from "../../../types";
import { formatMoney } from "../../../utils/helpers";
import { balanceText } from "../../../utils/privacy";
import { AccountTile } from "../../../mobile/accountTile";
import { AccountGroups } from "../../../mobile/ui/AccountGroups";
import { Footnote } from "../../../mobile/ui/Field";
import { Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { Sheet } from "../../../mobile/ui/Sheet";
import { Tile } from "../../../mobile/ui/Tile";
import { freeGoalAccounts } from "./goals";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  goal: Goal;
}

/** Де лежать гроші на ціль: наявна скарбничка чи готівка або нова скарбничка. */
export function GoalAccountSheet({ open, onOpenChange, goal }: Props) {
  const queryClient = useQueryClient();
  const { language } = useSettings();
  const { data: accounts = [], isSuccess } = useQuery({ queryKey: ["accounts"], queryFn: getAccountsApi });
  const { data: storageTypes = [] } = useQuery({ queryKey: ["storageTypes"], queryFn: getStorageTypesApi, staleTime: Infinity });
  const free = freeGoalAccounts(accounts);

  const link = useMutation({
    mutationFn: async (accountId: string | null) => {
      if (accountId) return linkAccountToGoalApi(goal.id, accountId);
      const type = storageTypes.find((t) => t.slug === "piggy_bank") ?? storageTypes[0];
      const created = await createAccountApi({
        name: goal.name,
        type: "piggy_bank",
        storage_type_id: type?.id ?? null,
        currency: goal.currency,
        initial_balance: 0,
        color: goal.color,
        goal_id: goal.id,
      });
      if (!created.goal_id) await linkAccountToGoalApi(goal.id, created.id);
    },
    onSuccess: () => {
      for (const key of [["goal", goal.id], ["goals"], ["accounts"]]) queryClient.invalidateQueries({ queryKey: key });
      toast.success("Рахунок прив'язано");
      onOpenChange(false);
    },
    onError: () => toast.error("Не вдалося прив'язати рахунок"),
  });
  const pick = (id: string | null) => (link.isPending ? undefined : () => link.mutate(id));

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Рахунок цілі">
      <Group>
        <Row
          onClick={pick(null)}
          leading={<Tile icon={<HiPlus size={18} />} tint="green" size={34} />}
          title="Нова скарбничка"
          subtitle={`«${goal.name}», ${goal.currency}`}
        />
      </Group>
      {free.length > 0 && (
        <Section caption="Наявні рахунки">
          <AccountGroups
            accounts={free}
            row={(account) => (
              <Row
                key={account.id}
                onClick={pick(account.id)}
                leading={<AccountTile account={account} size={34} />}
                title={account.name}
                trailing={<Meta>{balanceText(formatMoney(account.balance ?? 0, account.currency, language))}</Meta>}
              />
            )}
          />
        </Section>
      )}
      {isSuccess && free.length === 0 && <Footnote>Вільних скарбничок і готівки немає: решта вже прив'язана до інших цілей.</Footnote>}
    </Sheet>
  );
}
