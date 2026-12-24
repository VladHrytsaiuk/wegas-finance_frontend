import { keepPreviousData, useQuery } from "@tanstack/react-query";

import {
  endUserSessionsApi,
  getAdminUsersApi,
  getAuditApi,
  setUserAccessApi,
  setUserBlockedApi,
  type AuditKind,
} from "../../services/apiAdminUsers";
import { useAdminAction } from "./useAdminAction";

export const ADMIN_PAGE = 50;

export const useAdminUsers = (page = 0, search = "") =>
  useQuery({
    queryKey: ["admin", "users", page, search],
    queryFn: () => getAdminUsersApi(ADMIN_PAGE, page * ADMIN_PAGE, search),
    placeholderData: keepPreviousData,
  });

interface Target {
  id: string;
  on: boolean;
}

export const useSetBlocked = () =>
  useAdminAction(({ id, on }: Target) => setUserBlockedApi(id, on), ({ on }) => (on ? "Акаунт заблоковано" : "Акаунт розблоковано"));

export const useSetAccess = () =>
  useAdminAction(({ id, on }: Target) => setUserAccessApi(id, on), ({ on }) => (on ? "Доступ надано" : "Доступ забрано"));

export const useEndSessions = () => useAdminAction((id: string) => endUserSessionsApi(id), () => "Сеанси завершено");

export const useAudit = (page = 0, kind: AuditKind = "", limit = ADMIN_PAGE) =>
  useQuery({
    queryKey: ["admin", "audit", page, kind, limit],
    queryFn: () => getAuditApi(limit, page * limit, kind),
    placeholderData: keepPreviousData,
  });
