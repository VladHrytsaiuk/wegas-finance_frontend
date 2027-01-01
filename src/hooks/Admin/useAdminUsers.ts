import { keepPreviousData, useQuery } from "@tanstack/react-query";

import {
  endUserSessionsApi,
  getAdminUsersApi,
  getAuditApi,
  getPasswordLinkApi,
  getUserDataApi,
  purgeUserDataApi,
  setUserAccessApi,
  setUserBlockedApi,
  type AuditKind,
  type PurgeInput,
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

export const usePasswordLink = () => useAdminAction((id: string) => getPasswordLinkApi(id), () => "Посилання готове");

export const useUserData = (id: string) =>
  useQuery({ queryKey: ["admin", "user-data", id], queryFn: () => getUserDataApi(id) });

export const usePurgeData = (id: string) =>
  useAdminAction((input: PurgeInput) => purgeUserDataApi(id, input), () => "Стерто назавжди");

export const useAudit = (page = 0, kind: AuditKind = "", limit = ADMIN_PAGE) =>
  useQuery({
    queryKey: ["admin", "audit", page, kind, limit],
    queryFn: () => getAuditApi(limit, page * limit, kind),
    placeholderData: keepPreviousData,
  });
