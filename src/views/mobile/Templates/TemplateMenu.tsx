import { HiOutlineForward } from "react-icons/hi2";

import { useTemplateActions } from "../../../hooks/useTemplates";
import { MoreMenu } from "../../../mobile/ui/MoreMenu";
import { deleteIcon, editIcon } from "../../../mobile/ui/menuIcons";
import type { OperationTemplate } from "../../../services/apiTemplates";

/** «⋯» біля шаблону чи платежу: однакове в «Шаблонах» і в календарі. */
export function TemplateMenu({ template: t, onEdit, asPayment }: { template: OperationTemplate; onEdit: () => void; asPayment?: boolean }) {
  const { skip, remove } = useTemplateActions();
  return (
    <MoreMenu
      label={`Дії: ${t.title}`}
      actions={[
        { label: t.loan_id ? "Відкрити кредит" : "Змінити", icon: editIcon, onSelect: onEdit },
        ...(t.repeat ? [{ label: "Пропустити цей раз", icon: <HiOutlineForward size={20} aria-hidden="true" />, onSelect: () => skip.mutate(t) }] : []),
        // Платіж кредиту видаляють разом із кредитом.
        ...(t.loan_id ? [] : [{
          label: asPayment ? "Видалити платіж" : "Видалити шаблон",
          icon: deleteIcon,
          destructive: true,
          confirm: `Видалити «${t.title}»? Уже записані операції залишаться.`,
          onSelect: () => remove.mutate(t),
        }]),
      ]}
    />
  );
}
