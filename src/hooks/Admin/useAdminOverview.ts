import { useQuery } from "@tanstack/react-query";

import { getAdminStatsApi, setMaintenanceApi } from "../../services/apiAdminOverview";
import { useAdminAction } from "./useAdminAction";

export const useAdminOverview = () =>
  useQuery({ queryKey: ["admin", "overview"], queryFn: getAdminStatsApi, refetchInterval: 60_000 });

export const useSetMaintenance = () =>
  useAdminAction(setMaintenanceApi, (on) => (on ? "Технічні роботи ввімкнено" : "Застосунок знову працює для всіх"));
