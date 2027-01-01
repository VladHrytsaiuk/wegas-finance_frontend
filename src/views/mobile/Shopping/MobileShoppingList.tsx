import { useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  HiCheck,
  HiOutlineCheckCircle,
  HiOutlineCog6Tooth,
  HiOutlineEyeSlash,
  HiOutlineLockClosed,
  HiOutlineTrash,
} from "react-icons/hi2";
import styled from "styled-components";

import {
  getShoppingListsApi,
  getShoppingPricesApi,
  type ShoppingItem,
} from "../../../services/apiShopping";
import { useSettings } from "../../../context/SettingsContext";
import { useUsers } from "../../../hooks/Settings/useUsers";
import { useUserRole } from "../../../hooks/useUserRole";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { desk } from "../../../desktop/pane";
import { plural } from "../../../mobile/plural";
import { formatMoney } from "../../../utils/helpers";
import { AskRow } from "../../../mobile/ui/AskRow";
import { Amount, Group, Row, Section } from "../../../mobile/ui/Group";
import { Hasyk } from "../../../mobile/ui/Hasyk";
import { ConfirmSheet } from "../../../mobile/ui/ConfirmSheet";
import { ScreenState } from "../../../mobile/ui/Loader";
import { MoreMenu, type MenuAction } from "../../../mobile/ui/MoreMenu";
import { deleteIcon, editIcon } from "../../../mobile/ui/menuIcons";
import { NavBar, NavButton } from "../../../mobile/ui/NavBar";
import { recordId } from "../../../offline/recordId";
import { PricesSheet } from "./PricesSheet";
import { ListTile } from "./ListTile";
import { ShoppingListSheet } from "./ShoppingListSheet";
import { parseHiddenFrom } from "./shopping";
import { useShoppingActions } from "./useShoppingActions";
import { Page, Body, SortButton } from "../../../mobile/ui/Page";
import { Empty } from "../../../mobile/ui/Empty";

// Один список: поле додавання завжди вгорі, дотик до рядка — «куплено». Куплене
// стоїть стисло внизу, і звідти його повертають одним дотиком. Назви й видалення
// пунктів — у режимі «Змінити».

const Head = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
`;

const HeadText = styled.div`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;

  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    margin: 0;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
`;

const TitleInput = styled.input`
  width: 100%;
  min-width: 0;
  padding: 0;
  border: none;
  background: none;
  outline: none;
  font: inherit;
  font-size: 22px;
  line-height: 28px;
  font-weight: 650;
  letter-spacing: -0.01em;
  color: var(--m-label);
`;

const Sub = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 15px;
  color: var(--m-label-2);
`;

const ItemInput = styled.input`
  flex: 1;
  width: 100%;
  min-width: 0;
  padding: 0;
  border: none;
  background: none;
  outline: none;
  font: inherit;
  font-size: 16px;
  color: var(--m-label);

  &::placeholder {
    color: var(--m-placeholder);
  }
`;

/** Додавання завжди перед очима: поле лишається вгорі й над довгим списком. */
const AddForm = styled.form`
  position: sticky;
  top: calc(var(--m-navbar-h) + env(safe-area-inset-top));
  z-index: 5;
  margin: -8px 0;
  padding: 8px 0;
  background: var(--m-bg);

  ${desk} {
    top: 57px;
  }
`;

const AddField = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 52px;
  padding: 0 6px 0 16px;
  box-sizing: border-box;
  border: 1.5px solid transparent;
  border-radius: var(--m-radius-group);
  background: var(--m-field);
  cursor: text;

  &:focus-within {
    border-color: var(--m-accent);
  }
`;

const AddButton = styled.button`
  flex-shrink: 0;
  min-height: 40px;
  padding: 0 16px;
  border: none;
  border-radius: 10px;
  background: var(--m-accent);
  color: var(--m-on-accent);
  font: inherit;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;

  &:active {
    opacity: 0.8;
  }
`;

const Content = styled.div`
  display: flex;
  flex-direction: column;
  gap: 28px;

  /* Вибраний рядок не ховається під полем додавання. */
  [data-row],
  [role="checkbox"] {
    scroll-margin-top: calc(var(--m-navbar-h) + env(safe-area-inset-top) + 76px);
  }

  /* Через увесь широкий екран рядок із одного слова важко простежити очима. */
  ${desk} {
    max-width: 720px;
    gap: 24px;
  }
`;

const Circle = styled.span`
  flex-shrink: 0;
  width: 26px;
  height: 26px;
  box-sizing: border-box;
  border: 1.5px solid var(--m-label-3);
  border-radius: 50%;
`;

const Done = styled.div`
  display: flex;
  align-items: center;
  gap: 16px;

  h2,
  p {
    margin: 0;
  }

  h2 {
    font-size: 17px;
    line-height: 1.3;
    font-weight: 650;
    letter-spacing: -0.01em;
  }

  p {
    margin-top: 2px;
    font-size: 15px;
    line-height: 1.4;
    color: var(--m-label-2);
    text-wrap: pretty;
  }
`;

const BoughtRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding-top: 4px;
`;

const BoughtChip = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  min-height: 44px;
  padding: 0 14px 0 12px;
  border: none;
  border-radius: 22px;
  background: var(--m-field);
  color: var(--m-label-2);
  font: inherit;
  font-size: 15px;
  cursor: pointer;

  svg {
    flex-shrink: 0;
    color: var(--m-accent);
  }

  span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  @media (hover: hover) {
    &:hover {
      color: var(--m-label);
    }
  }

  ${desk} {
    min-height: 36px;
    font-size: 14px;
  }
`;

const IconButton = styled.button`
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  margin: -8px -11px -8px 0;
  padding: 0;
  border: none;
  background: none;
  cursor: pointer;
  color: var(--m-danger);
`;

const Bar = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
`;

interface EditRowProps {
  item: ShoppingItem;
  onRename: (item: ShoppingItem, name: string) => void;
  onDelete: (item: ShoppingItem) => void;
}

/** Пункт у режимі змін: назва й видалення. */
function EditRow({ item, onRename, onDelete }: EditRowProps) {
  const [name, setName] = useState(item.name);

  const commit = () => {
    const next = name.trim();
    if (!next) setName(item.name);
    else if (next !== item.name) onRename(item, next);
  };

  return (
    <Row
      title={
        <ItemInput
          type="text"
          aria-label="Назва пункту"
          value={name}
          enterKeyHint="done"
          onChange={(e) => setName(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
        />
      }
      trailing={
        <IconButton type="button" aria-label={`Видалити: ${item.name}`} onClick={() => onDelete(item)}>
          <HiOutlineTrash size={22} aria-hidden="true" />
        </IconButton>
      }
    />
  );
}

export default function MobileShoppingList() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { user } = useUserRole();
  const { users } = useUsers();
  const actions = useShoppingActions();
  const addRef = useRef<HTMLInputElement>(null);
  const [newItem, setNewItem] = useState("");
  const [editing, setEditing] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const [titleDraft, setTitleDraft] = useState<string | null>(null);

  const { data: lists = [], isLoading } = useQuery({
    queryKey: ["shopping-lists"],
    queryFn: getShoppingListsApi,
  });
  const list = lists.find((l) => l.id === id);
  usePageTitle(list?.title ?? "Покупки");
  const { language } = useSettings();
  const [pricesOpen, setPricesOpen] = useState(false);
  const wanted = list?.items.filter((i) => !i.is_bought) ?? [];
  const { data: prices = [] } = useQuery({
    queryKey: ["shopping-prices", id, wanted.map((i) => i.id + i.name).join()],
    queryFn: () => getShoppingPricesApi(id),
    enabled: wanted.length > 0,
    placeholderData: (previous) => previous,
    staleTime: 5 * 60_000,
    retry: false,
  });

  const back = (
    <NavBar backLabel="Покупки" onBack={() => navigate("/shopping")} />
  );

  if (!list) {
    return (
      <Page>
        {back}
        <ScreenState detail loading={isLoading}>Список не знайдено</ScreenState>
      </Page>
    );
  }

  const asked = wanted.filter((i) => i.maybe_name);
  const active = wanted.filter((i) => !i.maybe_name);
  const priced = prices.filter((p) => wanted.some((i) => i.id === p.item_id));
  const bought = list.items.filter((i) => i.is_bought);
  const isMine = String(list.user_id) === String(user?.id);
  const author = isMine
    ? null
    : users.find((u) => String(u.id) === String(list.user_id))?.name ||
      "Інший учасник";
  const hiddenNames = parseHiddenFrom(list.hidden_from)
    .map((uid) => users.find((u) => String(u.id) === uid)?.name)
    .filter(Boolean)
    .join(", ");

  const commitTitle = () => {
    const next = (titleDraft ?? list.title).trim();
    setTitleDraft(null);
    if (next && next !== list.title) {
      actions.updateList.mutate({ id: list.id, title: next });
    }
  };

  const addItem = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newItem.trim();
    addRef.current?.focus();
    if (!name) return;
    actions.addItem.mutate({ id: recordId(), listId: list.id, name });
    setNewItem(""); // фокус лишається в полі — можна вводити наступний товар
  };

  const toggle = (item: ShoppingItem) =>
    actions.toggleItem.mutate({ id: item.id, is_bought: !item.is_bought });

  const menu: MenuAction[] = [
    { label: "Налаштування списку", icon: <HiOutlineCog6Tooth size={20} aria-hidden="true" />, onSelect: () => setSettingsOpen(true) },
    { label: editing ? "Готово" : "Змінити пункти", icon: editIcon, onSelect: () => setEditing((v) => !v) },
    ...(bought.length > 0
      ? [
          {
            label: "Очистити куплені",
            icon: <HiOutlineCheckCircle size={20} aria-hidden="true" />,
            confirm: `Видалити куплені пункти (${bought.length}) зі списку?`,
            destructive: true,
            onSelect: () => actions.clearBought.mutate(list.id),
          },
        ]
      : []),
    {
      label: "Видалити список",
      icon: deleteIcon,
      destructive: true,
      confirm: `Видалити список «${list.title}» разом з усіма пунктами?`,
      onSelect: () =>
        actions.deleteList
          .mutateAsync(list.id)
          .then(() => navigate("/shopping", { replace: true }))
          .catch(() => undefined),
    },
  ];

  return (
    <Page>
      <NavBar
        backLabel="Покупки"
        onBack={() => navigate("/shopping")}
        trailing={
          <Bar>
            {editing && active.length === 0 && (
              <NavButton type="button" onClick={() => setEditing(false)}>
                Готово
              </NavButton>
            )}
            <MoreMenu label="Дії зі списком" actions={menu} />
          </Bar>
        }
      />
      <Body>
        <Head>
          <ListTile color={list.color} size={48} />
          <HeadText>
            <h1 className="sr-only">{list.title}</h1>
            <TitleInput
            data-lone=""
              type="text"
              aria-label="Назва списку"
              value={titleDraft ?? list.title}
              enterKeyHint="done"
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
              }}
            />
            <Sub>
              {list.visibility === "private" && (
                <>
                  <HiOutlineLockClosed size={13} /> Тільки я
                </>
              )}
              {list.visibility === "hidden" && (
                <>
                  <HiOutlineEyeSlash size={13} /> Приховано
                  {hiddenNames ? `: ${hiddenNames}` : ""}
                </>
              )}
              {list.visibility === "public" && "Уся сім'я"}
              {author ? ` · ${author}` : ""}
            </Sub>
          </HeadText>
        </Head>

        <Content>
          <AddForm onSubmit={addItem}>
            <AddField onClick={() => addRef.current?.focus()}>
              <ItemInput
                ref={addRef}
                type="text"
                aria-label="Додати пункт"
                placeholder="Що купити?"
                autoComplete="off"
                value={newItem}
                enterKeyHint="done"
                onChange={(e) => setNewItem(e.target.value)}
              />
              <AddButton type="submit">Додати</AddButton>
            </AddField>
          </AddForm>

          {asked.length > 0 && (
            <Section title="Це вже куплено?">
              <Group>
                {asked.map((item) => (
                  <AskRow
                    key={item.id}
                    title={item.name}
                    subtitle={`У чеку: ${item.maybe_name}`}
                    onYes={() => actions.answerItem.mutate({ item, same: true })}
                    onNo={() => actions.answerItem.mutate({ item, same: false })}
                  />
                ))}
              </Group>
            </Section>
          )}

          {active.length > 0 && (
            <Section
              title={`Купити · ${active.length}`}
              action={<SortButton onClick={() => setEditing((v) => !v)}>{editing ? "Готово" : "Змінити"}</SortButton>}
            >
              <Group>
                {active.map((item) =>
                  editing ? (
                    <EditRow
                      key={item.id}
                      item={item}
                      onRename={(it, name) => actions.renameItem.mutate({ id: it.id, name })}
                      onDelete={(it) => actions.deleteItem.mutate(it.id)}
                    />
                  ) : (
                    <Row
                      key={item.id}
                      leading={<Circle />}
                      title={item.name}
                      checked={false}
                      label={`Куплено: ${item.name}`}
                      onClick={() => toggle(item)}
                    />
                  ),
                )}
              </Group>
            </Section>
          )}

          {priced.length > 0 && !editing && (
            <Group>
              <Row
                onClick={() => setPricesOpen(true)}
                title="Орієнтовно"
                subtitle={`За вашими чеками, ${priced.length} з ${wanted.length} ${plural(wanted.length, "товару", "товарів", "товарів")}`}
                trailing={<Amount>{formatMoney(priced.reduce((sum, p) => sum + p.total, 0), priced[0].currency, language, false)}</Amount>}
                chevron
              />
            </Group>
          )}

          {list.items.length === 0 && (
            <Empty pose="pokupky" title="Що купуємо?">Впишіть товар у поле вгорі й натисніть «Додати».</Empty>
          )}
          {list.items.length > 0 && wanted.length === 0 && (
            <Done>
              <Hasyk pose="uspikh" width={84} />
              <div>
                <h2>Усе куплено</h2>
                <p>Щось знову закінчилось? Натисніть його нижче, і воно повернеться в список.</p>
              </div>
            </Done>
          )}

          {bought.length > 0 && (
            <Section title={`Куплено · ${bought.length}`} action={<SortButton onClick={() => setClearOpen(true)}>Очистити</SortButton>}>
              {editing ? (
                <Group>
                  {bought.map((item) => (
                    <EditRow
                      key={item.id}
                      item={item}
                      onRename={(it, name) => actions.renameItem.mutate({ id: it.id, name })}
                      onDelete={(it) => actions.deleteItem.mutate(it.id)}
                    />
                  ))}
                </Group>
              ) : (
                <BoughtRow>
                  {bought.map((item) => (
                    <BoughtChip
                      key={item.id}
                      type="button"
                      role="checkbox"
                      aria-checked
                      aria-label={`Повернути в список: ${item.name}`}
                      title={item.bought_name ? `За чеком: ${item.bought_name}. Повернути в список` : "Повернути в список"}
                      onClick={() => toggle(item)}
                    >
                      <HiCheck size={16} aria-hidden="true" />
                      <span>{item.name}</span>
                    </BoughtChip>
                  ))}
                </BoughtRow>
              )}
            </Section>
          )}
        </Content>
      </Body>

      <PricesSheet open={pricesOpen} onOpenChange={setPricesOpen} items={wanted} prices={priced} language={language} />
      <ConfirmSheet
        open={clearOpen}
        onOpenChange={setClearOpen}
        message={`Видалити куплені пункти (${bought.length}) зі списку?`}
        actions={[
          {
            label: "Очистити куплені",
            destructive: true,
            onSelect: () => actions.clearBought.mutate(list.id),
          },
        ]}
      />
      {settingsOpen && (
        <ShoppingListSheet
          open={settingsOpen}
          onOpenChange={(open) => !open && setSettingsOpen(false)}
          list={list}
        />
      )}
    </Page>
  );
}
