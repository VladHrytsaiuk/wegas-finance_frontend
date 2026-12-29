import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { HiOutlineSparkles, HiOutlineTrash } from "react-icons/hi2";
import styled from "styled-components";

import type { Category } from "../../../types";
import { useDebounce } from "../../../hooks/useDebounce";
import { predictCategoryApi } from "../../../services/apiTransactions";
import { formatMoney } from "../../../utils/helpers";
import { Sheet, SheetTextButton } from "../../../mobile/ui/Sheet";
import { Section, Group, Row, Amount, Meta } from "../../../mobile/ui/Group";
import { Tile } from "../../../mobile/ui/Tile";
import { categoryLabel } from "../../../mobile/categoryLabel";
import { plural } from "../../../mobile/plural";
import { lineText } from "../../../mobile/lineText";
import { numberField } from "../../../mobile/numberField";
import { CategoryPicker } from "./Pickers";
import { remembered, sortItems } from "./itemMemory";
import { AddButton, FieldInput, ItemFields } from "./ItemFields";
import {
  findKnown,
  itemTotal,
  itemsTotal,
  minorToInput,
  type DraftItem,
  type KnownItem,
} from "./items";

// Товари чека. Товар розгортається на своєму місці у списку, і кожна зміна
// записується одразу: окремої кнопки «Зберегти», про яку можна забути, немає.

const Total = styled(Amount)`
  font-weight: 600;
`;

// Розгорнутий товар — окрема картка, відсунута від решти чека.
const Cards = styled.div`
  display: grid;
  gap: 12px;
`;

const Editor = styled.div`
  border-top: 1px solid var(--m-separator);
`;

const Danger = styled.span`
  color: var(--m-danger);
`;

const Picked = styled(Meta)`
  font-weight: 600;
  color: var(--m-accent);
`;

const Start = styled.div`
  position: absolute;
  outline: none;
`;

// Сума з будь-яким роздільником → копійки.
function toMinor(value: string) {
  const number = Number.parseFloat(value.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(number) && number > 0 ? Math.round(number * 100) : 0;
}

/** Колонка панелі, що прокручується. */
function scroller(from: HTMLElement | null) {
  let box = from?.parentElement ?? null;
  while (box && !/auto|scroll/.test(getComputedStyle(box).overflowY)) box = box.parentElement;
  return box;
}

interface ItemEditorProps {
  item: DraftItem;
  onChange: (item: DraftItem) => void;
  onRemove: () => void;
  onDone: () => void;
  onPickCategory: () => void;
  known: KnownItem[];
  categories: Category[];
  mainCategoryId: string;
  currency: string;
  language: string;
}

function ItemEditor({ item, onChange, onRemove, onDone, onPickCategory, ...shared }: ItemEditorProps) {
  const [original] = useState(item);
  const [name, setName] = useState(item.name);
  const [price, setPrice] = useState(() => minorToInput(item.price));

  const apply = (patch: Partial<DraftItem>) => {
    const next = { ...item, ...patch };
    // Сума з чека лишається, якщо кількість і ціна ті самі (вагові товари).
    const untouched = next.quantity === original.quantity && next.price === original.price;
    const weighed = next.quantity === 1 ? original : undefined;
    onChange({
      ...next,
      total: untouched ? original.total : undefined,
      weight: weighed?.weight,
      unit: weighed?.unit,
    });
  };

  const before = sortItems([item], shared.known, shared.categories).items[0].categoryId;

  return (
    <Editor data-editor="">
      <Row
        onClick={onPickCategory}
        title="Категорія"
        trailing={<Meta data-picked="">{categoryLabel(shared.categories, item.categoryId || shared.mainCategoryId) ?? "Оберіть"}</Meta>}
        chevron
      />
      {before !== item.categoryId && (
        <Row
          onClick={() => apply({ categoryId: before })}
          title="Як минулого разу"
          trailing={<Picked data-picked="">{categoryLabel(shared.categories, before)}</Picked>}
        />
      )}
      <ItemFields
        {...shared}
        name={name}
        onName={(value) => {
          setName(value);
          // Порожню назву чи ціну не записуємо: поки стирають, у чеку лишається попередня.
          if (value.trim()) apply({ name: value.trim() });
        }}
        quantity={item.quantity}
        onQuantity={(quantity) => apply({ quantity })}
        price={price}
        onPrice={(value) => {
          setPrice(value);
          if (toMinor(value)) apply({ price: toMinor(value) });
        }}
        onSuggestion={(s) => {
          setName(s.name);
          if (s.price) setPrice(minorToInput(s.price));
          apply({ name: s.name, ...(s.price ? { price: s.price } : {}) });
        }}
        onEnter={onDone}
        ready={!!name.trim() && toMinor(price) > 0}
      />
      <Row
        onClick={onRemove}
        leading={<HiOutlineTrash size={20} color="var(--m-danger)" aria-hidden="true" />}
        title={<Danger>Видалити товар</Danger>}
      />
    </Editor>
  );
}

interface ItemsSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** «Готово»: інший напис і дія, коли прийшли виправити товар наявної операції. */
  doneLabel?: string;
  onDone?: () => void;
  /** Товар, який одразу розгорнути. */
  startIndex?: number;
  items: DraftItem[];
  discount: number;
  onChange: (items: DraftItem[], discount: number) => void;
  known: KnownItem[];
  categories: Category[];
  /** Категорія операції — для товарів без власної. */
  mainCategoryId: string;
  currency: string;
  language: string;
}

export function ItemsSheet({
  open,
  onOpenChange,
  doneLabel = "Готово",
  onDone,
  startIndex,
  items,
  discount,
  onChange,
  known,
  categories,
  mainCategoryId,
  currency,
  language,
}: ItemsSheetProps) {
  const nameInput = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [price, setPrice] = useState("");
  // null — категорію ще не обирали вручну, тоді вона підбирається сама.
  const [pickedCategory, setPickedCategory] = useState<string | null>(null);
  // Кому обирають категорію: товару зі списку чи новому.
  const [choosing, setChoosing] = useState<number | "new" | null>(null);
  const [discountText, setDiscountText] = useState(() => minorToInput(discount));
  const [editing, setEditing] = useState<number | null>(startIndex ?? null);
  // Порожній чек починають із нового товару; у готовому спершу видно товари.
  const [adding, setAdding] = useState(items.length === 0);
  const [wasOpen, setWasOpen] = useState(open);
  const [seen, setSeen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    setSeen(true);
    if (open && seen) {
      setEditing(null);
      setAdding(items.length === 0 || !!name.trim());
    }
  }
  // Де стояв рядок, якого торкнулися: після розгортання він лишається під пальцем.
  const held = useRef<{ index: number; top: number } | null>(null);

  const row = (index: number) => list.current?.querySelectorAll<HTMLElement>(":scope > * > [data-row]")[index];

  useLayoutEffect(() => {
    const at = held.current;
    held.current = null;
    const el = at ? row(at.index) : undefined;
    const box = el ? scroller(el) : null;
    if (!at || !el || !box) return;
    box.scrollTop += el.getBoundingClientRect().top - at.top;
    // Рядок перейшов до іншої картки: на ПК Tab має йти далі з нього.
    if (window.innerWidth >= 768) el.focus({ preventScroll: true });
    // Розгорнуте не ховається за нижнім краєм, але й сам рядок не їде за верхній.
    const editor = list.current?.querySelector("[data-editor]");
    if (!editor) return;
    const view = box.getBoundingClientRect();
    const below = editor.getBoundingClientRect().bottom + 12 - view.bottom;
    const room = el.getBoundingClientRect().top - view.top - 12;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (below > 0 && room > 0) box.scrollBy({ top: Math.min(below, room), behavior: calm ? "instant" : "smooth" });
  }, [editing]);

  // Товар, з якого прийшли, — одразу перед очима.
  useEffect(() => {
    if (!open || startIndex === undefined) return;
    const frame = requestAnimationFrame(() => {
      const el = list.current?.querySelectorAll<HTMLElement>(":scope > * > [data-row]")[startIndex];
      const box = el ? scroller(el) : null;
      if (el && box) box.scrollTop += el.getBoundingClientRect().top - box.getBoundingClientRect().top - 12;
    });
    return () => cancelAnimationFrame(frame);
  }, [open, startIndex]);

  const money = (minor: number) => formatMoney(minor, currency, language);
  const categoryName = (id: string) => categoryLabel(categories, id);

  // Знайомий товар — категорія з історії одразу; новий — питаємо бекенд.
  const exact = findKnown(known, name);
  const debouncedName = useDebounce(name.trim(), 400);
  const { data: predicted } = useQuery({
    queryKey: ["predictCategory", debouncedName],
    queryFn: () => predictCategoryApi(debouncedName),
    enabled: open && pickedCategory === null && !exact?.categoryId && debouncedName.length >= 3,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
  const autoCategory = remembered(known, categories, name) || exact?.categoryId || (debouncedName === name.trim() ? predicted : "") || "";
  const draftCategory = pickedCategory ?? (categoryName(autoCategory) ? autoCategory : "");

  const priceMinor = toMinor(price);
  const canAdd = name.trim().length > 0 && priceMinor > 0 && quantity > 0;

  const add = () => {
    if (!canAdd) return;
    onChange([...items, { name: name.trim(), quantity, price: priceMinor, categoryId: draftCategory }], discount);
    setName("");
    setQuantity(1);
    setPrice("");
    setPickedCategory(null);
  };

  const toggle = (index: number) => {
    const el = row(index);
    held.current = el ? { index, top: el.getBoundingClientRect().top } : null;
    setEditing(editing === index ? null : index);
    setAdding(false);
  };

  const close = () => {
    // Заповнений, але ще не доданий товар теж іде в чек.
    if (adding && canAdd) add();
    onOpenChange(false);
  };

  const line = (item: DraftItem, index: number) => {
    const category = categories.find((c) => c.id === (item.categoryId || mainCategoryId));
    return (
      <Fragment key={index}>
        <Row
          onClick={() => toggle(index)}
          expanded={editing === index}
          leading={<Tile iconName={category?.icon} color={category?.color} size={30} />}
          title={item.name}
          subtitle={[categoryName(category?.id ?? ""), lineText({ ...item, total: itemTotal(item) }, currency, language)]
            .filter(Boolean)
            .join(" · ")}
          trailing={<Amount>{money(itemTotal(item))}</Amount>}
        />
        {editing === index && (
          <ItemEditor
            item={item}
            onChange={(next) => onChange(items.map((it, i) => (i === index ? next : it)), discount)}
            onRemove={() => {
              setEditing(null);
              onChange(items.filter((_, i) => i !== index), discount);
            }}
            onDone={() => setEditing(null)}
            onPickCategory={() => setChoosing(index)}
            known={known}
            categories={categories}
            mainCategoryId={mainCategoryId}
            currency={currency}
            language={language}
          />
        )}
      </Fragment>
    );
  };

  const sorted = sortItems(items, known, categories);
  const total = itemsTotal(items, discount);
  const mainName = categoryName(mainCategoryId);
  const draftCategoryLabel = draftCategory
    ? categoryName(draftCategory)
    : mainName
      ? `Як в операції · ${mainName}`
      : "Як в операції";

  return (
    <Sheet
      nested
      open={open}
      onOpenChange={onOpenChange}
      title="Товари"
      hideCancel
      trailing={
        <SheetTextButton type="button" $bold onClick={onDone && !(adding && canAdd) ? onDone : close}>
          {doneLabel}
        </SheetTextButton>
      }
    >
      {/* На ПК з готового чека фокус не стрибає вниз, на «Знижку». */}
      {!adding && <Start data-start="" tabIndex={-1} />}
      {adding ? (
        <Section caption="Новий товар">
          <Group>
            <ItemFields
              nameInput={nameInput}
              name={name}
              onName={(value) => {
                setName(value);
                // Знайомий товар — одразу підставляємо його останню ціну.
                const match = findKnown(known, value);
                if (match && !price) setPrice(minorToInput(match.price));
              }}
              quantity={quantity}
              onQuantity={setQuantity}
              price={price}
              onPrice={setPrice}
              known={known}
              onSuggestion={(s) => {
                setName(s.name);
                setPrice(minorToInput(s.price));
              }}
              categories={categories}
              currency={currency}
              language={language}
              onEnter={() => {
                add();
                nameInput.current?.focus();
              }}
              ready={canAdd}
            >
              <Row
                onClick={() => setChoosing("new")}
                title="Категорія"
                trailing={<Meta data-picked="">{draftCategoryLabel}</Meta>}
                chevron
              />
            </ItemFields>
            <AddButton
              type="button"
              disabled={!canAdd}
              onClick={() => {
                add();
                // Наступний товар — одразу з клавіатурою.
                nameInput.current?.focus();
              }}
            >
              {quantity > 1 && priceMinor ? `Додати · ${money(quantity * priceMinor)}` : "Додати товар"}
            </AddButton>
          </Group>
        </Section>
      ) : (
        <Group>
          <AddButton
            type="button"
            onClick={() => {
              setEditing(null);
              setAdding(true);
            }}
          >
            Додати товар
          </AddButton>
        </Group>
      )}

      {sorted.count > 0 && (
        <Group>
          <Row
            onClick={() => onChange(sorted.items, discount)}
            leading={<HiOutlineSparkles size={22} color="var(--m-accent)" aria-hidden="true" />}
            title={`Розкласти ${sorted.count} ${plural(sorted.count, "товар", "товари", "товарів")}`}
            subtitle="За категоріями, як минулого разу"
          />
        </Group>
      )}

      {items.length > 0 && (
        <Section caption={`У чеку · ${items.length}`}>
          <Cards ref={list}>
            {[
              { key: "above", from: 0, to: editing ?? items.length },
              { key: "open", from: editing ?? items.length, to: (editing ?? items.length) + 1 },
              { key: "below", from: (editing ?? items.length) + 1, to: items.length },
            ]
              .filter(({ from, to }) => from < Math.min(to, items.length))
              .map(({ key, from, to }) => <Group key={key}>{items.slice(from, to).map((item, i) => line(item, from + i))}</Group>)}
          </Cards>
        </Section>
      )}

      <Group>
        <Row
          title="Знижка"
          trailing={
            <FieldInput
              type="text"
              inputMode="decimal"
              aria-label="Знижка"
              placeholder="0,00"
              {...numberField(discountText, (text) => {
                setDiscountText(text);
                onChange(items, toMinor(text));
              })}
            />
          }
        />
        <Row
          title="Разом"
          trailing={total > 0 ? <Total>{money(total)}</Total> : <Meta>—</Meta>}
        />
      </Group>

      <CategoryPicker
        open={choosing !== null}
        onOpenChange={(next) => !next && setChoosing(null)}
        categories={categories}
        value={typeof choosing === "number" ? (items[choosing]?.categoryId ?? "") : draftCategory}
        onSelect={(id) => {
          if (typeof choosing === "number") onChange(items.map((it, i) => (i === choosing ? { ...it, categoryId: id } : it)), discount);
          else setPickedCategory(id);
        }}
        noneLabel={mainName ? `Як в операції · ${mainName}` : "Як в операції"}
        near={mainCategoryId}
      />
    </Sheet>
  );
}
