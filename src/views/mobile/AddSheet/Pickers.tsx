import { useMemo, useState } from "react";
import { HiCheck } from "react-icons/hi2";
import styled from "styled-components";

import type { Category } from "../../../types";
import type { Account } from "../../../services/apiAccounts";
import { formatMoney } from "../../../utils/helpers";
import { balanceText } from "../../../utils/privacy";
import { useIsMobile } from "../../../hooks/useIsMobile";
import { useBanks } from "../../../hooks/useBanks";
import { accountBank } from "../../../mobile/accountBank";
import { AccountTile } from "../../../mobile/accountTile";
import { Sheet } from "../../../mobile/ui/Sheet";
import { AccountGroups } from "../../../mobile/ui/AccountGroups";
import { Section, Group, Indent, Row, Meta } from "../../../mobile/ui/Group";
import { Footnote } from "../../../mobile/ui/Field";
import { matches, startsWith } from "../../../mobile/search";
import { SearchField } from "../../../mobile/ui/SearchField";
import { Tile } from "../../../mobile/ui/Tile";

const Check = styled(HiCheck)`
  width: 20px;
  height: 20px;
  color: var(--m-accent);
`;

interface CategoryPickerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: Category[];
  value: string;
  onSelect: (id: string) => void;
  /** Пункт «без власної категорії» зверху (значення ""). */
  noneLabel?: string;
  /** Найчастіші категорії, перші найважливіші. */
  frequent?: string[];
  /** Категорія, чий розділ стоїть першим і вже розгорнутий: товари АТБ шукають у «Продуктах». */
  near?: string;
}

// Дерево категорій. Спершу видно часті й розділи, підкатегорії відкриває дотик.
// Пошук розгортає знайдене, і кожна підкатегорія стоїть під своїм розділом.
export function CategoryPicker({ open, onOpenChange, categories, value, onSelect, noneLabel, frequent = [], near }: CategoryPickerProps) {
  const [query, setQuery] = useState("");
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const searching = !!query.trim();
  const nearby = categories.find((c) => c.id === near);
  const nearRoot = nearby?.parent_id || nearby?.id;

  const groups = useMemo(() => {
    const ids = new Set(categories.map((c) => c.id));
    const roots = categories.filter((c) => !c.parent_id || !ids.has(c.parent_id));
    const all = roots.map((root) => ({ root, own: true, kids: categories.filter((c) => c.parent_id === root.id) }));
    if (!query.trim()) return all.sort((x, y) => Number(y.root.id === nearRoot) - Number(x.root.id === nearRoot));
    const rank = (g: (typeof all)[number]) => (startsWith(g.root.name, query) ? 0 : g.kids.some((k) => startsWith(k.name, query)) ? 1 : g.own ? 2 : 3);
    return all
      .map(({ root, kids }) => {
        const own = matches(root.name, query);
        return { root, own, kids: own ? kids : kids.filter((k) => matches(`${root.name} ${k.name}`, query)) };
      })
      .filter((g) => g.own || g.kids.length > 0)
      .sort((x, y) => rank(x) - rank(y));
  }, [categories, query, nearRoot]);

  const close = (next: boolean) => {
    if (!next) {
      setQuery("");
      setToggled({});
    }
    onOpenChange(next);
  };
  const pick = (id: string) => {
    onSelect(id);
    close(false);
  };
  const mark = (id: string) => (id === value ? <Check aria-label="Обрано" /> : undefined);
  const picked = categories.find((c) => c.id === value);
  const often = searching ? [] : frequent.flatMap((id) => categories.find((c) => c.id === id) ?? []).slice(0, 5);

  return (
    <Sheet nested open={open} onOpenChange={close} title="Категорія">
      <SearchField value={query} onChange={setQuery} label="Пошук категорії" />
      {noneLabel && !searching && (
        <Group>
          <Row onClick={() => pick("")} title={noneLabel} trailing={mark("")} />
        </Group>
      )}
      {often.length > 0 && (
        <Section caption="Часті">
          <Group>
            {often.map((c) => (
              <Row
                key={c.id}
                onClick={() => pick(c.id)}
                leading={<Tile iconName={c.icon} color={c.color} size={30} />}
                title={c.name}
                subtitle={categories.find((p) => p.id === c.parent_id)?.name}
                trailing={mark(c.id)}
              />
            ))}
          </Group>
        </Section>
      )}
      {groups.length > 0 ? (
        <Section caption={often.length > 0 ? "Усі категорії" : undefined}>
          <Group>
            {groups.flatMap(({ root, own, kids }) => {
              const tile = <Tile iconName={root.icon} color={root.color} size={30} />;
              const children = kids.map((c) => (
                <Row
                  key={c.id}
                  onClick={() => pick(c.id)}
                  leading={
                    <Indent>
                      <Tile iconName={c.icon} color={c.color} size={28} />
                    </Indent>
                  }
                  title={c.name}
                  trailing={mark(c.id)}
                />
              ));
              // Розділ без збігу лише підказує, де лежить знайдене: Enter його не візьме.
              if (searching) return [<Row key={root.id} onClick={own ? () => pick(root.id) : undefined} leading={tile} title={own ? root.name : <Meta>{root.name}</Meta>} trailing={mark(root.id)} />, ...children];
              if (!kids.length) return [<Row key={root.id} onClick={() => pick(root.id)} leading={tile} title={root.name} trailing={mark(root.id)} />];
              const unfolded = toggled[root.id] ?? (picked?.id === root.id || picked?.parent_id === root.id || nearRoot === root.id);
              return [
                <Row
                  key={root.id}
                  onClick={() => setToggled({ ...toggled, [root.id]: !unfolded })}
                  expanded={unfolded}
                  leading={tile}
                  title={root.name}
                  subtitle={unfolded ? undefined : kids.map((k) => k.name).join(", ")}
                />,
                ...(unfolded
                  ? [
                      <Row
                        key={`${root.id}-all`}
                        onClick={() => pick(root.id)}
                        leading={
                          <Indent>
                            <Tile iconName={root.icon} color={root.color} size={28} />
                          </Indent>
                        }
                        title={`${root.name} загалом`}
                        trailing={mark(root.id)}
                      />,
                      ...children,
                    ]
                  : []),
              ];
            })}
          </Group>
        </Section>
      ) : (
        <Footnote>Такої категорії немає. Спробуйте інше слово.</Footnote>
      )}
    </Sheet>
  );
}

interface AccountPickerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  accounts: Account[];
  users: { id: string; name: string }[];
  currentUserId?: string;
  value: string;
  onSelect: (id: string) => void;
  language: string;
}

// Рахунки згруповані за власником (мої — першими), далі за видом; у кожному виді
// звичайні рахунки перед синхронізованими з банком.
export function AccountPicker({
  open,
  onOpenChange,
  title,
  accounts,
  users,
  currentUserId,
  value,
  onSelect,
  language,
}: AccountPickerProps) {
  const [query, setQuery] = useState("");
  const isMobile = useIsMobile();
  const banks = useBanks();

  const owners = useMemo(() => {
    const visible = accounts
      .filter((a) => matches(`${a.name} ${accountBank(a, banks)}`, query))
      .sort(
        (a, b) =>
          Number(!!a.is_synced) - Number(!!b.is_synced) ||
          a.name.localeCompare(b.name),
      );
    const groups = new Map<string, Account[]>();
    for (const account of visible) {
      const key = account.user_id || "";
      groups.set(key, [...(groups.get(key) || []), account]);
    }
    return [...groups.entries()]
      .sort(
        ([a], [b]) => Number(b === currentUserId) - Number(a === currentUserId),
      )
      .map(([userId, items]) => ({
        userId,
        caption:
          userId === currentUserId
            ? "Мої"
            : users.find((u) => u.id === userId)?.name || "Інші",
        items,
      }));
  }, [accounts, users, currentUserId, query, banks]);

  return (
    <Sheet nested open={open} onOpenChange={onOpenChange} title={title}>
      {accounts.length > (isMobile ? 8 : 4) && (
        <SearchField value={query} onChange={setQuery} label="Пошук рахунку" />
      )}
      {owners.map((owner) => (
        <Section
          key={owner.userId}
          caption={owners.length > 1 ? owner.caption : undefined}
        >
          <AccountGroups
            accounts={owner.items}
            row={(account) => (
              <Row
                key={account.id}
                onClick={() => {
                  onSelect(account.id);
                  setQuery("");
                  onOpenChange(false);
                }}
                leading={<AccountTile account={account} size={30} />}
                title={account.name}
                subtitle={
                  [accountBank(account, banks), account.is_synced && "синхронізується"].filter(Boolean).join(", ") || undefined
                }
                trailing={
                  account.id === value ? (
                    <Check aria-label="Обрано" />
                  ) : (
                    <Meta>
                      {balanceText(formatMoney(account.balance, account.currency, language))}
                    </Meta>
                  )
                }
              />
            )}
          />
        </Section>
      ))}
    </Sheet>
  );
}
