import { useState } from "react";
import axios from "axios";
import { subDays, endOfDay, format } from "date-fns";
import { uk, enGB } from "date-fns/locale";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";

import { useStatsExport } from "../Stats/useStatsExport";
import { getExportData, getExportBackup } from "../../services/apiExport";
import {
  generateXLSX,
  generateCSV,
  generatePDF,
} from "../../utils/fileGenerators";

interface UseExportPageProps {
  initialFrom?: number;
  initialTo?: number;
  initialAccountIds?: string[];
  initialTab?: "transactions" | "stats" | "backup";
}

export const useExportPage = (props?: UseExportPageProps) => {
  const { t, i18n } = useTranslation();

  const {
    initialFrom = subDays(new Date(), 30).getTime(),
    initialTo = endOfDay(new Date()).getTime(),
    initialAccountIds = [],
    initialTab = "transactions",
  } = props || {};

  // --- UI State ---
  const [activeTab, setActiveTab] = useState<"transactions" | "stats" | "backup">(
    initialTab
  );
  const [loading, setLoading] = useState(false);

  // --- Date Range ---
  const [dateRange, setDateRange] = useState({
    from: initialFrom,
    to: initialTo,
  });

  // --- Transactions Filters & Format ---
  const [transFilters, setTransFilters] = useState({
    accountIds: initialAccountIds,
    categoryIds: [] as string[],
    counterpartyIds: [] as string[],
    userIds: [] as string[],
    type: [] as string[],
  });
  const [transFormat, setTransFormat] = useState<"xlsx" | "csv" | "pdf">(
    "xlsx"
  );

  // --- Stats Filters & Options ---
  const [statsAccountIds, setStatsAccountIds] = useState<string[]>(initialAccountIds);
  const [statsOptions, setStatsOptions] = useState({
    summary: true,
    topTransactions: true,
    categories: true,
    counterparties: false,
    tags: false,
  });

  // --- Hooks ---
  const { generateReport, loading: statsLoading } = useStatsExport();

  // --- Handlers ---
  const handleTransFilterChange = (key: string, val: string[]) => {
    setTransFilters((prev) => ({ ...prev, [key]: val }));
  };

  const toggleStatsOption = (key: keyof typeof statsOptions) => {
    setStatsOptions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // --- Action: Export Transactions ---
  const handleExportTransactions = async () => {
    setLoading(true);
    const toastId = toast.loading(t("export_import:exportPage.status_generating"));
    try {
      const data = await getExportData({
        from: dateRange.from,
        to: dateRange.to,
        ...transFilters,
      });

      if (!data?.length) {
        toast.error(t("export_import:exportPage.status_empty"), { id: toastId });
        return;
      }

      const fileName = `Export_${new Date().toISOString().slice(0, 10)}`;

      if (transFormat === "xlsx") await generateXLSX(data, fileName, t);
      if (transFormat === "csv") generateCSV(data, fileName, t);
      if (transFormat === "pdf") generatePDF(data, fileName, t);

      toast.success(t("export_import:exportPage.status_ready", { count: data.length }), {
        id: toastId,
      });
    } catch {
      toast.error(t("export_import:exportPage.status_error"), { id: toastId });
    } finally {
      setLoading(false);
    }
  };

  // --- Action: Export Stats ---
  const handleExportStats = async () => {
    const currentLocale = i18n.language === "uk" ? uk : enGB;
    const label = `${format(dateRange.from, "d MMM", {
      locale: currentLocale,
    })} - ${format(dateRange.to, "d MMM yyyy", { locale: currentLocale })}`;

    await generateReport(
      { from: dateRange.from, to: dateRange.to, accountIds: statsAccountIds },
      statsOptions,
      label
    );
  };

  // --- Action: Export Backup ---
  const handleExportBackup = async () => {
    setLoading(true);
    const toastId = toast.loading(t("export_import:exportPage.status_generating_backup"));
    try {
      const blob = await getExportBackup();
      
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `Backup_${new Date().toISOString().slice(0, 10)}.json`);
      document.body.appendChild(link);
      link.click();
      link.parentNode?.removeChild(link);
      
      toast.success(t("export_import:exportPage.status_backup_ready"), { id: toastId });
    } catch (error: unknown) {
      const errorMessage = axios.isAxiosError(error)
        ? error.message
        : t("export_import:exportPage.status_error");
      toast.error(errorMessage, { id: toastId });
    } finally {
      setLoading(false);
    }
  };

  const handleExport =
    activeTab === "transactions" 
      ? handleExportTransactions 
      : activeTab === "stats" 
      ? handleExportStats
      : handleExportBackup;

  return {
    state: {
      activeTab,
      loading: loading || statsLoading,
      dateRange,
      transFilters,
      transFormat,
      statsAccountIds,
      statsOptions,
    },
    actions: {
      setActiveTab,
      setDateRange,
      handleTransFilterChange,
      setTransFormat,
      setStatsAccountIds,
      toggleStatsOption,
      handleExport,
    },
    t,
  };
};
