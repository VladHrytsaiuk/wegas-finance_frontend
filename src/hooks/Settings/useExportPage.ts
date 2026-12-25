import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import toast from "react-hot-toast";

import { categoryLabel } from "../../mobile/categoryLabel";
import { getExportBackup, getExportData, type ExportParams } from "../../services/apiExport";
import { getCategoriesApi } from "../../services/apiCategories";
import { accountTitle, saveStatement, type StatementFormat } from "../../utils/statementFile";
import { useStatsExport, type ReportOptions } from "../Stats/useStatsExport";

export type ExportTab = "transactions" | "stats" | "backup";

const day = (ms: number) => format(ms, "dd.MM.yyyy");
/** Імʼя файлу має читатись і відкриватись у будь-якій системі. */
const safeName = (text: string) => text.replace(/[\\/:*?"<>|•]+/g, " ").trim().replace(/\s+/g, "-");

/** Що завантажити й чим: операції рахунків, звіт зі статистики або резервна копія. */
export function useExportPage(tab: ExportTab, range: { from: number; to: number }, filters: Omit<ExportParams, "from" | "to">) {
  const [saving, setSaving] = useState(false);
  const { data: categories = [] } = useQuery({ queryKey: ["categories"], queryFn: getCategoriesApi });
  const { generateReport, loading: statsLoading } = useStatsExport();

  const params: ExportParams = { ...range, ...filters };
  // Те, що ввійде у файл, видно ще до завантаження.
  const preview = useQuery({
    queryKey: ["transactions", "export", params],
    queryFn: () => getExportData(params),
    enabled: tab === "transactions",
    placeholderData: keepPreviousData,
  });

  // Для «Весь час» період — від першої операції до сьогодні.
  const rows = preview.data?.rows ?? [];
  const since = range.from > 0 ? range.from : (rows.at(-1)?.date ?? range.to);
  const until = Math.min(range.to, Date.now());

  const period = `${day(since)} – ${day(until)}`;

  const downloadOperations = async (kind: StatementFormat) => {
    const data = preview.data;
    if (!data) return;
    setSaving(true);
    try {
      const single = data.accounts.length === 1 ? data.accounts[0] : undefined;
      await saveStatement(kind, {
        data,
        period,
        fileName: `${single ? `Виписка_${safeName(accountTitle(single))}` : "Операції"}_${format(since, "yyyy-MM-dd")}_${format(until, "yyyy-MM-dd")}`,
        categoryName: (id) => categoryLabel(categories, id),
      });
      toast.success("Файл завантажено");
    } catch {
      toast.error("Не вдалося створити файл. Спробуйте ще раз");
    } finally {
      setSaving(false);
    }
  };

  const downloadReport = (options: ReportOptions) =>
    generateReport({ ...range, accountIds: filters.accountIds ?? [] }, options, range.from > 0 ? period : "весь час");

  const downloadBackup = async () => {
    setSaving(true);
    try {
      const { saveAs } = await import("file-saver");
      saveAs(await getExportBackup(), `Backup_${format(new Date(), "yyyy-MM-dd")}.json`);
      toast.success("Резервну копію завантажено");
    } catch {
      toast.error("Не вдалося завантажити копію. Спробуйте ще раз");
    } finally {
      setSaving(false);
    }
  };

  return {
    preview: preview.data,
    refreshing: preview.isFetching,
    failed: preview.isError,
    busy: saving || statsLoading,
    downloadOperations,
    downloadReport,
    downloadBackup,
  };
}
