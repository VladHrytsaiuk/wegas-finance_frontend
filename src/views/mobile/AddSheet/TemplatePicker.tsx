import { HiArrowsRightLeft } from "react-icons/hi2";

import { Group, Meta, Row } from "../../../mobile/ui/Group";
import { Sheet } from "../../../mobile/ui/Sheet";
import { Tile } from "../../../mobile/ui/Tile";
import type { Account } from "../../../services/apiAccounts";
import type { OperationTemplate } from "../../../services/apiTemplates";
import type { Category } from "../../../types";
import { formatMoney } from "../../../utils/helpers";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  templates: OperationTemplate[];
  categories: Category[];
  accounts: Account[];
  language: string;
  onSelect: (template: OperationTemplate) => void;
}

/** Вибір шаблону: заповнює всю форму нової операції. */
export function TemplatePicker({ open, onOpenChange, templates, categories, accounts, language, onSelect }: Props) {
  return (
    <Sheet nested open={open} onOpenChange={onOpenChange} title="Шаблони">
      <Group>
        {templates.map((t) => {
          const category = categories.find((c) => c.id === t.category_id);
          const account = accounts.find((a) => a.id === t.account_id);
          return (
            <Row
              key={t.id}
              onClick={() => {
                onSelect(t);
                onOpenChange(false);
              }}
              leading={t.type === "transfer" ? <Tile icon={<HiArrowsRightLeft size={18} />} size={30} /> : <Tile iconName={category?.icon} color={category?.color} size={30} />}
              title={t.title}
              subtitle={account?.name}
              trailing={t.amount > 0 && <Meta>{formatMoney(t.amount, account?.currency ?? "UAH", language, t.amount % 100 !== 0)}</Meta>}
            />
          );
        })}
      </Group>
    </Sheet>
  );
}
