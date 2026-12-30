import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { getReadings } from "../../services/apiUtility";
import { forecastUtility } from "../../views/mobile/Utility/forecast";
import { useUtilityMeters } from "./useUtility";

export function useUtilityForecast() {
  const { meters, isLoading: metersLoading } = useUtilityMeters();
  const { data: readings, isLoading } = useQuery({
    queryKey: ["utilityReadings", "all"],
    queryFn: () => getReadings(),
    enabled: meters.length > 0,
  });
  const forecast = useMemo(() => (readings ? forecastUtility(meters, readings) : null), [meters, readings]);
  return { forecast: forecast?.items.length ? forecast : null, isLoading: metersLoading || isLoading };
}
