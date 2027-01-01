import { CounterpartyTile } from "../../../mobile/counterpartyTile";
import { Tile } from "../../../mobile/ui/Tile";
import type { Category, Counterparty } from "../../../types";
import type { PickOption } from "./MultiPickSheet";

/** Дерево категорій для вибору кількох: вибір групи вибирає й підкатегорії. */
export function categoryPickOptions(categories: Category[], withType = true): PickOption[] {
  const roots = categories.filter((c) => !c.parent_id);
  return roots.flatMap((root) => {
    const kids = categories.filter((c) => c.parent_id === root.id);
    return [
      {
        id: root.id,
        label: withType ? `${root.name} · ${root.type === "income" ? "дохід" : "витрата"}` : root.name,
        leading: <Tile iconName={root.icon} color={root.color} size={30} />,
        children: kids.map((k) => k.id),
      },
      ...kids.map((k) => ({
        id: k.id,
        label: k.name,
        leading: <Tile iconName={k.icon} color={k.color} size={26} />,
        nested: true,
      })),
    ];
  });
}

export const counterpartyPickOptions = (counterparties: Counterparty[]): PickOption[] =>
  counterparties.map((cp) => ({ id: cp.id, label: cp.name, leading: <CounterpartyTile cp={cp} size={30} /> }));
