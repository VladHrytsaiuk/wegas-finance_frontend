import { useQuery } from "@tanstack/react-query";

import {
  archiveCatalogApi,
  getCatalogApi,
  restoreCatalogApi,
  saveCatalogApi,
  type CatalogInput,
  type CatalogKind,
} from "../../services/apiAdminCatalog";
import { useAdminAction } from "./useAdminAction";

export const useCatalog = (kind: CatalogKind, enabled = true) =>
  useQuery({ queryKey: ["admin", "catalog", kind], queryFn: () => getCatalogApi(kind), enabled });

export const useSaveCatalog = () =>
  useAdminAction(
    ({ kind, input, id }: { kind: CatalogKind; input: CatalogInput; id?: string }) => saveCatalogApi(kind, input, id),
    ({ id }) => (id ? "Збережено" : "Додано"),
  );

interface Target {
  kind: CatalogKind;
  id: string;
}

export const useArchiveCatalog = () =>
  useAdminAction(({ kind, id }: Target) => archiveCatalogApi(kind, id), () => "Прибрано в архів");

export const useRestoreCatalog = () =>
  useAdminAction(({ kind, id }: Target) => restoreCatalogApi(kind, id), () => "Повернуто в довідник");
