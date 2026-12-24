import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import type { AxiosError } from "axios";
import styled from "styled-components";

import { useSettings } from "../../../context/SettingsContext";
import { useCategories, usePastMonths } from "../../../hooks/Budgets/useBudgets";
import { useUserRole } from "../../../hooks/useUserRole";
import { categoryLabel } from "../../../mobile/categoryLabel";
import { decimalInput } from "../../../mobile/decimal";
import { Footnote, RowInput } from "../../../mobile/ui/Field";
import { Group, Meta, Row } from "../../../mobile/ui/Group";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { Tile } from "../../../mobile/ui/Tile";
import { createBudgetApi, updateBudgetApi, type Budget } from "../../../services/apiBudgets";
import { formatMoney } from "../../../utils/helpers";
import { CategoryPicker } from "../AddSheet/Pickers";
import { roundedLimit } from "./budgets";

const ErrorText = styled.p`
  margin: 8px 16px 0;
  font-size: 14px;
  color: var(--m-danger);
`;

const toMinor = (value: string) => {
  const n = Number.parseFloat(value.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
};

interface BudgetSheetProps {
  onClose: () => void;
  onSaved?: (budget: Budget) => void;
  /** Ліміт, який змінюють; без нього — новий. */
  budget?: Budget;
  budgets: Budget[];
  personal: boolean;
}

export function BudgetSheet({ onClose, onSaved, budget, budgets, personal }: BudgetSheetProps) {
  const queryClient = useQueryClient();
  const { currency: baseCurrency, language } = useSettings();
  const { role } = useUserRole();
  const categories = useCategories();
  const [categoryId, setCategoryId] = useState(budget?.category_id ?? "");
  const [amount, setAmount] = useState(budget ? decimalInput(budget.amount / 100) : "");
  const [picking, setPicking] = useState(false);
  const [tried, setTried] = useState(false);

  // Обрали категорію, де ліміт уже є, — змінюємо його, а не відмовляємо.
  const current = budget ?? budgets.find((b) => b.category_id === categoryId);
  const currency = current?.currency ?? baseCurrency;
  const { average, months } = usePastMonths(categoryId, currency, categories);
  const category = categories.find((c) => c.id === categoryId);
  const minor = toMinor(amount);
  const isPersonal = personal || role === "child";

  const problem = !categoryId ? "Оберіть категорію" : minor <= 0 ? "Вкажіть суму, більшу за нуль" : "";

  const save = useMutation({
    mutationFn: () =>
      current
        ? updateBudgetApi({ id: current.id, amount: minor })
        : createBudgetApi({ category_id: categoryId, amount: minor, personal }),
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: ["stats", "budgets"] });
      toast.success(current ? "Ліміт змінено" : "Ліміт додано");
      onClose();
      onSaved?.(saved);
    },
    onError: (error: AxiosError<{ error?: string }>) => {
      const text = error.response?.data?.error ?? "";
      toast.error(/[а-яіїєґ]/i.test(text) ? text : "Не вдалося зберегти ліміт");
    },
  });

  const submit = () => {
    setTried(true);
    if (!problem) save.mutate();
    else if (categoryId) document.getElementById("budget-amount")?.focus();
  };

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={budget ? "Змінити ліміт" : "Новий ліміт"}
      footer={
        <PrimaryButton type="button" disabled={save.isPending} onClick={submit}>
          {save.isPending ? "Збереження…" : "Зберегти"}
        </PrimaryButton>
      }
    >
      <div>
        <Group>
          <Row
            onClick={budget ? undefined : () => setPicking(true)}
            leading={category && <Tile iconName={category.icon} color={category.color} size={30} />}
            title={category ? categoryLabel(categories, category.id) : "Категорія"}
            trailing={!category && <Meta>Обрати</Meta>}
            chevron={!budget}
          />
          <Row
            title="Ліміт на місяць"
            trailing={
              <RowInput
                id="budget-amount"
                type="text"
                inputMode="decimal"
                aria-label="Ліміт на місяць"
                placeholder={formatMoney(0, currency, language, false)}
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^\d.,\s]/g, ""))}
              />
            }
          />
          {average > 0 && (
            <Row
              onClick={() => setAmount(decimalInput(roundedLimit(average) / 100))}
              title="Узяти середнє"
              subtitle={months.length > 1 ? "За попередні місяці" : "За минулий місяць"}
              trailing={<Meta>{formatMoney(average, currency, language, false)}</Meta>}
            />
          )}
        </Group>
        {tried && problem && <ErrorText role="alert">{problem}</ErrorText>}
        <Footnote style={{ margin: "8px 16px 0" }}>
          {isPersonal
            ? "Особистий ліміт: видно лише вам, рахуються витрати з ваших рахунків."
            : "Сімейний ліміт: рахуються витрати всієї родини."}{" "}
          Підкатегорії входять у суму, щомісяця відлік починається з нуля.
        </Footnote>
      </div>

      <CategoryPicker
        open={picking}
        onOpenChange={setPicking}
        categories={categories.filter((c) => c.type === "expense")}
        value={categoryId}
        onSelect={(id) => {
          setCategoryId(id);
          const existing = budgets.find((b) => b.category_id === id);
          if (existing) setAmount(decimalInput(existing.amount / 100));
        }}
      />
    </Sheet>
  );
}
