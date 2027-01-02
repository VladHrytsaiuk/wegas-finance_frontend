import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import type { AxiosError } from "axios";
import styled from "styled-components";

import { useSettings } from "../../../context/SettingsContext";
import { useBudgetDay, useCategories, usePastMonths } from "../../../hooks/Budgets/useBudgets";
import { useUserRole } from "../../../hooks/useUserRole";
import { moneyInput, parseMinor } from "../../../mobile/decimal";
import { Footnote, RowInput, Switch } from "../../../mobile/ui/Field";
import { Group, Meta, Row } from "../../../mobile/ui/Group";
import { Segmented } from "../../../mobile/ui/Segmented";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { Tile } from "../../../mobile/ui/Tile";
import { createBudgetApi, updateBudgetApi, type Budget, type BudgetPeriod } from "../../../services/apiBudgets";
import { formatMoney } from "../../../utils/helpers";
import { CategoryPicker } from "../AddSheet/Pickers";
import { MultiPickSheet } from "../Settings/MultiPickSheet";
import { categoryPickOptions } from "../Settings/pickOptions";
import { budgetBranch, categoriesLabel, roundedLimit, sameSet, topmost } from "./budgets";
import { numberField } from "../../../mobile/numberField";

const ErrorText = styled.p`
  margin: 8px 16px 0;
  font-size: 14px;
  color: var(--m-danger);
`;

interface BudgetSheetProps {
  onClose: () => void;
  /** Ліміт, який змінюють; без нього — новий. */
  budget?: Budget;
  /** З чого почати новий ліміт: категорія й сума. */
  start?: { categoryId: string; amount: number };
  budgets: Budget[];
  personal: boolean;
}

export function BudgetSheet({ onClose, budget, start, budgets, personal }: BudgetSheetProps) {
  const queryClient = useQueryClient();
  const { currency: baseCurrency, language } = useSettings();
  const { role } = useUserRole();
  const categories = useCategories();
  const { supported } = useBudgetDay();
  const [ids, setIds] = useState(budget?.category_ids ?? (start ? [start.categoryId] : []));
  const [period, setPeriod] = useState<BudgetPeriod>(budget?.period ?? "month");
  const [rollover, setRollover] = useState(budget?.rollover ?? false);
  const [name, setName] = useState(budget?.name ?? "");
  const [amount, setAmount] = useState(budget ? moneyInput(budget.amount) : start ? moneyInput(start.amount) : "");
  const [picking, setPicking] = useState(false);
  const [tried, setTried] = useState(false);

  // Обрали категорію, де ліміт уже є, — змінюємо його, а не відмовляємо.
  const current = budget ?? budgets.find((b) => b.period === period && sameSet(b.category_ids, ids));
  const currency = current?.currency ?? baseCurrency;
  const { average, months } = usePastMonths(ids, currency, categories);
  const category = categories.find((c) => c.id === ids[0]);
  const yearly = period === "year";
  const usual = yearly ? average * 12 : average;
  const amountLabel = yearly ? "Ліміт на рік" : "Ліміт на місяць";
  const expenses = categories.filter((c) => c.type === "expense");
  const minor = parseMinor(amount);
  const isPersonal = personal || role === "child";

  const problem = ids.length === 0 ? "Оберіть категорію" : minor <= 0 ? "Вкажіть суму, більшу за нуль" : "";

  const save = useMutation({
    mutationFn: () => {
      const input = {
        category_id: ids[0],
        category_ids: ids,
        amount: minor,
        name: ids.length > 1 ? name.trim() : "",
        period,
        rollover: rollover && !yearly,
      };
      return current ? updateBudgetApi({ id: current.id, ...input }) : createBudgetApi({ ...input, personal });
    },
    onSuccess: async () => {
      void queryClient.invalidateQueries({ queryKey: ["stats", "hasyk"] }); // поради знають про ліміти
      await queryClient.invalidateQueries({ queryKey: ["stats", "budgets"] });
      toast.success(current ? "Ліміт змінено" : "Ліміт додано");
      onClose();
    },
    onError: (error: AxiosError<{ error?: string }>) => {
      const text = error.response?.data?.error ?? "";
      toast.error(/[а-яіїєґ]/i.test(text) ? text : "Не вдалося зберегти ліміт");
    },
  });

  const submit = () => {
    setTried(true);
    if (!problem) save.mutate();
    else if (ids.length > 0) document.getElementById("budget-amount")?.focus();
  };

  // Такий ліміт уже є — показуємо його, щоб змінити.
  const choose = (nextIds: string[], nextPeriod: BudgetPeriod) => {
    setIds(nextIds);
    setPeriod(nextPeriod);
    const existing = budget ? undefined : budgets.find((b) => b.period === nextPeriod && sameSet(b.category_ids, nextIds));
    if (!existing) return;
    setAmount(moneyInput(existing.amount));
    setRollover(existing.rollover);
    setName(existing.name);
  };

  const shown = budgetBranch(categories, ids);
  const pick = (next: string[]) => {
    // Зняли підкатегорію — розділ уже не весь, лишаються його інші підкатегорії.
    const removed = new Set(shown.filter((id) => !next.includes(id)));
    const kept = next.filter((id) => !budgetBranch(categories, [id]).some((child) => removed.has(child)));
    choose(topmost(categories, kept), period);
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
      {supported && (
        <Segmented
          label="Період ліміту"
          value={period}
          onChange={(next) => choose(ids, next)}
          options={[
            { value: "month", label: "На місяць" },
            { value: "year", label: "На рік" },
          ]}
        />
      )}
      <div>
        <Group>
          <Row
            onClick={budget && !supported ? undefined : () => setPicking(true)}
            leading={category && <Tile iconName={category.icon} color={category.color} size={30} />}
            title={category ? categoriesLabel(categories, ids) : "Категорія"}
            trailing={!category && <Meta>Обрати</Meta>}
            chevron={!budget || supported}
          />
          {ids.length > 1 && (
            <Row
              title="Назва"
              trailing={
                <RowInput
                  type="text"
                  aria-label="Назва ліміту"
                  maxLength={60}
                  placeholder="Необовʼязково"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              }
            />
          )}
          <Row
            title={amountLabel}
            trailing={
              <RowInput
                id="budget-amount"
                type="text"
                inputMode="decimal"
                aria-label={amountLabel}
                placeholder={formatMoney(0, currency, language, false)}
                {...numberField(amount, setAmount)}
              />
            }
          />
          {average > 0 && (
            <Row
              onClick={() => setAmount(moneyInput(roundedLimit(usual)))}
              title="Узяти середнє"
              subtitle={yearly ? "Середній місяць × 12" : months.length > 1 ? "За попередні місяці" : "За минулий місяць"}
              trailing={<Meta>{formatMoney(usual, currency, language, false)}</Meta>}
            />
          )}
          {supported && !yearly && (
            <Row title="Переносити залишок" trailing={<Switch label="Переносити залишок" checked={rollover} onChange={setRollover} />} />
          )}
        </Group>
        {tried && problem && <ErrorText role="alert">{problem}</ErrorText>}
        <Footnote style={{ margin: "8px 16px 0" }}>
          {isPersonal
            ? "Особистий ліміт: видно лише вам, рахуються витрати з ваших рахунків."
            : "Сімейний ліміт: рахуються витрати всієї родини."}{" "}
          Підкатегорії входять у суму.{" "}
          {yearly
            ? "Відлік починається 1 січня."
            : rollover
              ? "Невитрачене додається до наступного місяця, перевитрата не віднімається."
              : "Щомісяця відлік починається з нуля."}
        </Footnote>
      </div>

      {supported ? (
        <MultiPickSheet
          open={picking}
          onOpenChange={setPicking}
          title="Категорії"
          options={categoryPickOptions(expenses, false)}
          value={shown}
          onChange={pick}
        />
      ) : (
        <CategoryPicker open={picking} onOpenChange={setPicking} categories={expenses} value={ids[0] ?? ""} onSelect={(id) => choose([id], "month")} />
      )}
    </Sheet>
  );
}
