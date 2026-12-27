import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format, isSameYear } from "date-fns";
import { uk, enUS } from "date-fns/locale";
import styled from "styled-components";

import { useSettings } from "../../../context/SettingsContext";
import { useCategoryReview } from "../../../hooks/useCategoryReview";
import { plural } from "../../../mobile/plural";
import { Chip, WrapRow } from "../../../mobile/ui/Chips";
import { Footnote, TextAction } from "../../../mobile/ui/Field";
import { Amount } from "../../../mobile/ui/Group";
import { Sheet } from "../../../mobile/ui/Sheet";
import { Tile } from "../../../mobile/ui/Tile";
import { getCategoriesApi } from "../../../services/apiCategories";
import type { ReviewGroup } from "../../../services/apiCategoryReview";
import type { Category } from "../../../types";
import { formatMoney } from "../../../utils/helpers";
import { CategoryPicker } from "../AddSheet/Pickers";

// Одна людина чи магазин — одне питання. Відповідь діє й на наступні операції.

/** Поки відповідей мало, пропонуємо те, на що перекази людям ідуть найчастіше. */
const USUAL: Record<ReviewGroup["type"], string[]> = {
  expense: ["допомога рідним", "подарунки та квіти", "подарунки", "благодійність", "житло"],
  income: ["зарплата", "подарунки"],
};
const CHIPS = 4;
const PAGE = 20;

const List = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;
`;

const Item = styled.li`
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px 0;

  & + & {
    border-top: 1px solid var(--m-separator);
  }

  &:first-child {
    padding-top: 0;
  }
`;

const Head = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;

  > div {
    flex: 1;
    min-width: 0;
  }

  strong {
    display: block;
    font-size: 16px;
    font-weight: 600;
    overflow-wrap: anywhere;
  }

  small {
    font-size: 14px;
    color: var(--m-label-2);
  }
`;

const Keep = styled(TextAction)`
  margin: -4px 0;
  padding: 0 8px;
`;

const Done = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 44px;
  font-size: 15px;

  span {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  button {
    margin: 0;
    font-weight: 600;
  }
`;

const All = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0 20px;
  margin: -8px 0;

  button {
    margin: 0;
  }
`;

interface SheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CategoryReviewSheet({ open, onOpenChange }: SheetProps) {
  const { language } = useSettings();
  const { groups, suggestions, transferCategory, answer, undo } = useCategoryReview();
  const { data } = useQuery({ queryKey: ["categories"], queryFn: getCategoriesApi });
  const categories = (data ?? []) as Category[];
  const [picking, setPicking] = useState<ReviewGroup | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  // Сповіщення за відкритим вікном не натиснути, тому «Повернути» стоїть у самому вікні.
  const [last, setLast] = useState<{ groups: ReviewGroup[]; text: string } | null>(null);
  const locale = language === "uk" ? uk : enUS;

  const byId = (id: string) => categories.find((c) => c.id === id);
  const offered = (group: ReviewGroup) => {
    const usual = USUAL[group.type].flatMap((name) => categories.find((c) => c.type === group.type && c.name.trim().toLowerCase() === name)?.id ?? []);
    const first = group.type === "expense" && transferCategory ? [transferCategory] : [];
    return [...new Set([...first, ...(suggestions[group.type] ?? []), ...usual])]
      .filter((id) => id !== group.category_id)
      .flatMap((id) => byId(id) ?? [])
      .slice(0, CHIPS);
  };
  const save = (chosen: ReviewGroup[], text: string, categoryId?: string) => {
    answer(chosen, categoryId);
    setLast({ groups: chosen, text });
  };
  const choose = (group: ReviewGroup, category: Category) => save([group], `${group.name}: ${category.name}`, category.id);

  // Старі перекази сервер писав в іншу категорію: їх можна перенести разом.
  const elsewhere = groups.filter((g) => g.type === "expense" && transferCategory && g.category_id !== transferCategory && byId(g.category_id)?.name === "Допомога рідним");

  const close = (next: boolean) => {
    if (!next) {
      setLimit(PAGE);
      setLast(null);
    }
    onOpenChange(next);
  };

  return (
    <>
      <Sheet
        open={open}
        onOpenChange={close}
        title="Уточніть категорії"
        cancelLabel="Закрити"
        footer={
          last && (
            <Done role="status">
              <span>{last.text}</span>
              {/* Порожню категорію сервер не поверне, тож і не обіцяємо. */}
              {last.groups.every((g) => g.category_id) && (
                <TextAction
                  onClick={() => {
                    undo(last.groups);
                    setLast(null);
                  }}
                >
                  Повернути
                </TextAction>
              )}
            </Done>
          )
        }
      >
        {groups.length === 0 ? (
          <Footnote>Усе уточнено. Наступні операції тим самим людям запишемо так само.</Footnote>
        ) : (
          <>
            <Footnote>Банк не каже, за що ці гроші. Виберіть категорію, і наступні операції цій людині чи магазину запишемо так само.</Footnote>
            {groups.length > 2 && (
              <All>
                {elsewhere.length > 1 && (
                  <TextAction onClick={() => save(elsewhere, "Перенесено в «Перекази»", transferCategory)}>«Допомога рідним» → «Перекази»: {elsewhere.length}</TextAction>
                )}
                <TextAction onClick={() => save(groups, "Лишили як є")}>Лишити всі як є</TextAction>
              </All>
            )}
            <List>
              {groups.slice(0, limit).map((group) => {
                const current = byId(group.category_id);
                const day = format(group.last_date, isSameYear(group.last_date, new Date()) ? "d MMMM" : "d MMM yyyy", { locale });
                return (
                  <Item key={group.ids[0]} aria-label={group.name}>
                    <Head>
                      <Tile iconName={current?.icon} color={current?.color} size={36} />
                      <div>
                        <strong>{group.name || "Без опису"}</strong>
                        <small>
                          {current?.name ?? "Без категорії"} · {group.ids.length > 1 ? `${group.ids.length} ${plural(group.ids.length, "операція", "операції", "операцій")}, остання ${day}` : day}
                        </small>
                      </div>
                      <Amount $tone={group.type === "income" ? "income" : "default"}>
                        {group.type === "income" ? "+" : "−"}
                        {formatMoney(group.total, group.currency, language)}
                      </Amount>
                    </Head>
                    <WrapRow role="group" aria-label={`Категорія: ${group.name}`}>
                      {offered(group).map((c) => (
                        <Chip key={c.id} $active={false} aria-pressed={undefined} onClick={() => choose(group, c)}>
                          {c.name}
                        </Chip>
                      ))}
                      <Chip
                        $active={false}
                        aria-pressed={undefined}
                        onClick={() => {
                          setPicking(group);
                          setPickerOpen(true);
                        }}
                      >
                        Інша…
                      </Chip>
                      <Keep onClick={() => save([group], `${group.name}: лишили як є`)}>Лишити</Keep>
                    </WrapRow>
                  </Item>
                );
              })}
            </List>
            {groups.length > limit && <TextAction onClick={() => setLimit(limit + PAGE)}>Показати ще {Math.min(PAGE, groups.length - limit)}</TextAction>}
          </>
        )}
      </Sheet>
      {picking && (
        <CategoryPicker
          open={pickerOpen}
          onOpenChange={setPickerOpen}
          categories={categories.filter((c) => c.type === picking.type)}
          value={picking.category_id}
          onSelect={(id) => {
            const category = byId(id);
            if (category) choose(picking, category);
          }}
          frequent={offered(picking).map((c) => c.id)}
        />
      )}
    </>
  );
}
