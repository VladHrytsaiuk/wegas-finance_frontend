import { useNavigate } from "react-router-dom";
import styled from "styled-components";

import { useSettings } from "../../../context/SettingsContext";
import { useUtilityAnalytics } from "../../../hooks/Utility/useUtilityAnalytics";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { formatMoney } from "../../../utils/helpers";
import { Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { ScreenState } from "../../../mobile/ui/Loader";
import { NavBar } from "../../../mobile/ui/NavBar";
import { LargeTitle } from "../../../mobile/ui/Screen";
import { Footnote } from "../../../mobile/ui/Field";
import { Tile } from "../../../mobile/ui/Tile";
import { useUtilityForecast } from "../../../hooks/Utility/useUtilityForecast";
import { forecastTotals } from "./forecast";
import { monthLabel, monthName, serviceType } from "./utility";
import { Page, Body } from "../../../mobile/ui/Page";
import { Empty } from "../../../mobile/ui/Empty";

// Аналітика комуналки: за рік, середній платіж і витрати по місяцях зі
// стовпчиками за типами послуг (кожен колір — свій тип).

const Tiles = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
`;

const Stat = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 14px 16px;
  border-radius: var(--m-radius-group);
  background: var(--m-surface);

  strong {
    font-size: 20px;
    letter-spacing: -0.01em;
  }
`;

const Bar = styled.span`
  display: flex;
  width: 100%;
  height: 8px;
  margin-top: 6px;
  border-radius: 4px;
  overflow: hidden;
  background: var(--m-fill);
`;

const Segment = styled.span<{ $color: string; $pct: number }>`
  display: block;
  height: 100%;
  width: ${(p) => p.$pct}%;
  background: ${(p) => p.$color};
`;

const Legend = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px 16px;
  font-size: 14px;
  color: var(--m-label-2);

  span {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  i {
    width: 10px;
    height: 10px;
    border-radius: 50%;
  }
`;

const Sub = styled.span`
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 4px;
`;

export default function MobileUtilityAnalytics() {
  usePageTitle("Аналітика комуналки");
  const navigate = useNavigate();
  const { language } = useSettings();
  const { isLoading, chartData, allKeys, totalYearCost, avgMonthly, hasData } =
    useUtilityAnalytics();
  const { forecast, isLoading: forecastLoading } = useUtilityForecast();
  const total = (period: "month" | "year") =>
    forecast ? forecastTotals(forecast.items, period).map(([currency, sum]) => formatMoney(sum, currency, language)).join(" + ") : "";
  const money = (major: number) => formatMoney(major * 100, "UAH", language);

  type Row = Record<string, number | string>;
  const monthTotal = (row: Row) =>
    allKeys.reduce((sum, key) => sum + Number(row[key] || 0), 0);
  const peak = Math.max(1, ...(chartData as Row[]).map(monthTotal));

  return (
    <Page>
      <NavBar backLabel="Комуналка" onBack={() => navigate("/utility")} />
      <Body>
        <LargeTitle title="Аналітика" />

        {(isLoading || forecastLoading) && <ScreenState loading />}
        {!isLoading && !forecastLoading && !hasData && !forecast && (
          <Empty pose="statystyka" title="Даних ще немає">За цей період рахувати нічого.</Empty>
        )}

        {forecast && !isLoading && (
          <Section title="Прогноз">
            <Tiles>
              <Stat>
                <Meta>На {monthName(forecast.month)}</Meta>
                <strong>≈ {total("month")}</strong>
              </Stat>
              <Stat>
                <Meta>На рік наперед</Meta>
                <strong>≈ {total("year")}</strong>
              </Stat>
            </Tiles>
            <Group>
              {forecast.items.map(({ meter, month, basis }) => {
                const type = serviceType(meter.type);
                return (
                  <Row
                    key={meter.id}
                    to={`/utility/${meter.id}`}
                    leading={<Tile icon={<type.Icon size={24} />} color={type.color} size={40} />}
                    title={meter.name}
                    subtitle={{ year: "Як торік", average: "За середнім", flat: "Щомісяця" }[basis]}
                    trailing={<strong>{formatMoney(month, meter.currency, language)}</strong>}
                  />
                );
              })}
            </Group>
            <Footnote>
              За нинішніми тарифами.
              {forecast.averaged && " Де торішніх показників немає, рахуємо за середнім, без сезону."}
              {forecast.skipped.length > 0 && ` Не враховано, бо замало свіжих показників: ${forecast.skipped.map((m) => m.name).join(", ")}.`}
            </Footnote>
          </Section>
        )}

        {hasData && (
          <>
            <Section title="За останній рік">
            <Tiles>
              <Stat>
                <Meta>Всього за рік</Meta>
                <strong>{money(totalYearCost)}</strong>
              </Stat>
              <Stat>
                <Meta>У середньому на місяць</Meta>
                <strong>{money(avgMonthly)}</strong>
              </Stat>
            </Tiles>
            </Section>

            <Legend aria-label="Типи послуг">
              {allKeys.map((key) => (
                <span key={key}>
                  <i style={{ background: serviceType(key).color }} />
                  {serviceType(key).label}
                </span>
              ))}
            </Legend>

            <Section caption="По місяцях">
              <Group>
                {[...(chartData as Row[])].reverse().map((row) => {
                  const total = monthTotal(row);
                  return (
                    <Row
                      key={String(row.month)}
                      title={monthLabel(String(row.month))}
                      subtitle={
                        <Sub>
                          <Bar role="img" aria-label="Частки типів послуг">
                            {allKeys.map((key) => {
                              const value = Number(row[key] || 0);
                              return value > 0 ? (
                                <Segment
                                  key={key}
                                  $color={serviceType(key).color}
                                  $pct={(value / peak) * 100}
                                  title={`${serviceType(key).label}: ${money(value)}`}
                                />
                              ) : null;
                            })}
                          </Bar>
                        </Sub>
                      }
                      trailing={<strong>{money(total)}</strong>}
                    />
                  );
                })}
              </Group>
            </Section>
          </>
        )}
      </Body>
    </Page>
  );
}
