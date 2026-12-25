import { useQuery } from "@tanstack/react-query";

import { BUILT_IN_BANKS } from "../mobile/bankLogo";
import { getBanksApi } from "../services/apiBanks";

/** Запит списку банків: міняється рідко, а плиток рахунків на екрані багато. */
export const useBanksQuery = () => useQuery({ queryKey: ["banks"], queryFn: getBanksApi, staleTime: 30 * 60_000, retryOnMount: false });

/** Банки разом з архівними. Є завжди: доки сервер мовчить, працюють вбудовані. */
export const useBanks = () => useBanksQuery().data ?? BUILT_IN_BANKS;
