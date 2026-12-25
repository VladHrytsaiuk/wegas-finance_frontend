import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import toast from "react-hot-toast";

import { useSettings } from "../../context/SettingsContext";
import { getCategoriesApi } from "../../services/apiCategories";
import { statsService, type TopStat } from "../../services/apiStats";
import type { Category } from "../../types";
import { exportToExcel, type ExportSheet } from "../../utils/excelExport";
import { groupByParent, lastYear, monthPoints, monthTitle } from "../../views/mobile/Statistics/statistics";

export interface ReportOptions {
  summary: boolean;
  topTransactions: boolean;
  categories: boolean;
  counterparties: boolean;
  tags: boolean;
}

interface ReportFilter {
  from: number;
  to: number;
  accountIds: string[];
}

const hryvnias = (minor: number) => minor / 100;

/** Частка від усіх витрат: «12,4%» як число, щоб у таблиці можна було рахувати. */
const withShare = (rows: TopStat[], total: number, label: string, nameOf: (row: TopStat) => string = (r) => r.name) => {
  return rows.map((r) => ({ [label]: nameOf(r), Сума: hryvnias(r.total), "Частка, %": total ? Math.round((r.total / total) * 1000) / 10 : 0 }));
};

/** Звіт зі статистики в Excel: кілька аркушів за вибраний період і рахунки. */
export function useStatsExport() {
  const [loading, setLoading] = useState(false);
  const { currency } = useSettings();
  const { data: categories = [] } = useQuery({ queryKey: ["categories"], queryFn: getCategoriesApi });

  const collect = async (range: ReportFilter, options: ReportOptions) => {
    const filter = { ...range, currency };
    const top = (entity: "category" | "counterparty" | "tag") => statsService.getTopStats("expense", entity, filter, 0);
    const year = { ...filter, ...lastYear() };
    const [totals, income, expense, largest, byCategory, byShop, byTag] = await Promise.all([
      statsService.getDashboard(filter),
      options.summary ? statsService.getTrend("income", year, { byMonth: true }) : [],
      options.summary ? statsService.getTrend("expense", year, { byMonth: true }) : [],
      options.topTransactions ? statsService.getLargest("expense", filter, 15) : undefined,
      options.categories ? top("category") : [],
      options.counterparties ? top("counterparty") : [],
      options.tags ? top("tag") : [],
    ]);

    const sheets: ExportSheet[] = [];
    const add = (name: string, data: ExportSheet["data"]) => data.length && sheets.push({ name, data });
    if (options.summary && (totals.total_income || totals.total_expense)) {
      const left = totals.total_income - totals.total_expense;
      add("Підсумки", [
        { Показник: "Доходи", Значення: hryvnias(totals.total_income), Одиниця: currency },
        { Показник: "Витрати", Значення: hryvnias(totals.total_expense), Одиниця: currency },
        { Показник: "Лишилось", Значення: hryvnias(left), Одиниця: currency },
        { Показник: "Лишилось від доходів", Значення: totals.total_income ? Math.round((left / totals.total_income) * 1000) / 10 : 0, Одиниця: "%" },
      ]);
    }
    const { months, totals: flows } = monthPoints(income, expense);
    add(
      "По місяцях",
      months.map((m, i) => ({
        Місяць: monthTitle(m),
        Доходи: hryvnias(flows[0][i]),
        Витрати: hryvnias(flows[1][i]),
        Лишилось: hryvnias(flows[0][i] - flows[1][i]),
      })),
    );
    add(
      "Топ-15 витрат",
      (largest?.rows ?? []).map((tx) => ({
        Дата: format(tx.date, "dd.MM.yyyy"),
        Сума: hryvnias(tx.part),
        Валюта: tx.account?.currency || currency,
        Контрагент: tx.counterparty?.name ?? "",
        Категорія: tx.category?.name ?? "Без категорії",
        Нотатка: tx.note ?? "",
      })),
    );
    const list = categories as Category[];
    add("Категорії", withShare(groupByParent(byCategory, list), totals.total_expense, "Категорія"));
    add(
      "Підкатегорії",
      withShare(byCategory, totals.total_expense, "Підкатегорія", (r) => {
        const own = list.find((c) => c.id === r.id);
        const parent = own?.parent_id ? list.find((c) => c.id === own.parent_id) : undefined;
        return parent ? `${parent.name} / ${r.name}` : r.name;
      }),
    );
    add("Контрагенти", withShare(byShop, totals.total_expense, "Контрагент"));
    // Одна операція може мати кілька тегів, тож частки тут нічого не означали б.
    add("Теги", byTag.map((r) => ({ Тег: r.name, Сума: hryvnias(r.total) })));
    return sheets;
  };

  const generateReport = async (range: ReportFilter, options: ReportOptions, period: string) => {
    if (!Object.values(options).some(Boolean)) {
      toast.error("Увімкніть хоча б один розділ звіту");
      return;
    }
    setLoading(true);
    try {
      const sheets = await collect(range, options);
      if (sheets.length === 0) {
        toast.error("За цей період даних немає");
        return;
      }
      await exportToExcel(sheets, `Статистика_${format(range.from || lastYear().from, "yyyy-MM-dd")}_${format(Math.min(range.to, Date.now()), "yyyy-MM-dd")}`, period);
      toast.success("Звіт завантажено");
    } catch {
      toast.error("Не вдалося створити звіт. Спробуйте ще раз");
    } finally {
      setLoading(false);
    }
  };

  return { generateReport, loading };
}
