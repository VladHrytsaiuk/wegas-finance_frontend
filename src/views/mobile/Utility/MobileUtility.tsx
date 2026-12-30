import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { HiOutlineCalendarDays, HiOutlineChartBar, HiOutlinePencilSquare, HiPlus } from "react-icons/hi2";
import styled from "styled-components";

import { useSettings } from "../../../context/SettingsContext";
import { useUtilityMeters } from "../../../hooks/Utility/useUtility";
import { formatMoney } from "../../../utils/helpers";
import { Amount, Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { ConfirmSheet } from "../../../mobile/ui/ConfirmSheet";
import { ScreenState } from "../../../mobile/ui/Loader";
import { NavBar, NavButton } from "../../../mobile/ui/NavBar";
import { LargeTitle } from "../../../mobile/ui/Screen";
import { SearchField } from "../../../mobile/ui/SearchField";
import { Tile } from "../../../mobile/ui/Tile";
import { MeterFormSheet } from "./MeterFormSheet";
import {
  filterMeters,
  fmtNumber,
  groupMeters,
  meterDebt,
  METER_GROUPINGS,
  monthName,
  SERVICE_TYPES,
  serviceType,
  type MeterGrouping,
  unitLabel,
} from "./utility";
import { useUtilityForecast } from "../../../hooks/Utility/useUtilityForecast";
import { forecastTotals } from "./forecast";
import { ReadingsSheet } from "./ReadingsSheet";
import { useUrlState } from "../../../mobile/useUrlState";
import { Page, Body, SortPick } from "../../../mobile/ui/Page";
import { Empty, NothingFound } from "../../../mobile/ui/Empty";
import { Chip, ChipRow } from "../../../mobile/ui/Chips";

// Комуналка: лічильники з групуванням, пошуком і фільтром за типом.

const Debt = styled(Meta)`
  color: var(--m-warn);
`;

const GROUPINGS = METER_GROUPINGS.map((g) => g.value);

export default function MobileUtility() {
  const navigate = useNavigate();
  const { language } = useSettings();
  const { meters, isLoading } = useUtilityMeters();
  const [query, setQuery] = useState("");
  const [typesParam, setTypesParam] = useUrlState<string>("types", "");
  const types = useMemo(() => (typesParam ? typesParam.split(",") : []), [typesParam]);
  const [grouping, setGrouping] = useUrlState<MeterGrouping>("group", "asset", GROUPINGS);
  const [groupingOpen, setGroupingOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [entering, setEntering] = useState(false);
  const { forecast } = useUtilityForecast();

  const groups = useMemo(
    () => groupMeters(filterMeters(meters, query, types), grouping),
    [meters, query, types, grouping],
  );
  const shown = groups.reduce((n, g) => n + g.meters.length, 0);
  const toggleType = (value: string) =>
    setTypesParam(
      (types.includes(value) ? types.filter((v) => v !== value) : [...types, value]).join(","),
    );

  // Лише ті послуги, які справді є; вибрана не зникає.
  const present = SERVICE_TYPES.filter((t) => types.includes(t.value) || meters.some((m) => m.type === t.value));

  return (
    <Page>
      <NavBar
        backLabel="Ще"
        onBack={() => navigate("/more")}
        trailing={
          <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <NavButton
              type="button"
              aria-label="Аналітика"
              onClick={() => navigate("/utility/analytics")}
            >
              <HiOutlineChartBar size={24} />
            </NavButton>
            <NavButton
              type="button"
              aria-label="Нова послуга"
              onClick={() => setCreating(true)}
            >
              <HiPlus size={24} />
            </NavButton>
          </span>
        }
      />
      <Body>
        <LargeTitle title="Комуналка" />

        {meters.length > 0 && (
          <>
            <SearchField
              value={query}
              onChange={setQuery}
              label="Пошук лічильників"
            />
            {present.length > 1 && <ChipRow role="group" aria-label="Тип послуги">
              <Chip $active={!types.length} onClick={() => setTypesParam("")}>
                Усі
              </Chip>
              {present.map((t) => (
                <Chip
                  key={t.value}
                  type="button"
                  $active={types.includes(t.value)}
                  onClick={() => toggleType(t.value)}
                >
                  {t.label}
                </Chip>
              ))}
            </ChipRow>}
          </>
        )}

        {isLoading && <ScreenState loading />}

        {meters.length > 0 && (
          <Group>
            {meters.length > 1 && (
              <Row
                onClick={() => setEntering(true)}
                leading={<Tile icon={<HiOutlinePencilSquare size={24} />} size={40} />}
                title="Внести всі показники"
                chevron
              />
            )}
            {forecast && (
              <Row
                to="/utility/analytics"
                leading={<Tile icon={<HiOutlineCalendarDays size={24} />} size={40} />}
                title={`Прогноз на ${monthName(forecast.month)}`}
                trailing={<Amount>≈ {forecastTotals(forecast.items, "month").map(([currency, sum]) => formatMoney(sum, currency, language)).join(" + ")}</Amount>}
                chevron
              />
            )}
          </Group>
        )}

        {groups.map((group, index) => (
          <Section
            key={group.name}
            caption={`${group.name} · ${group.meters.length}`}
            action={
              index === 0 ? (
                <SortPick onClick={() => setGroupingOpen(true)} label={METER_GROUPINGS.find((g) => g.value === grouping)?.label} />
              ) : undefined
            }
          >
            <Group>
              {group.meters.map((meter) => {
                const type = serviceType(meter.type);
                const debt = meterDebt(meter);
                return (
                  <Row
                    key={meter.id}
                    to={`/utility/${meter.id}`}
                    leading={
                      <Tile
                        icon={<type.Icon size={24} />}
                        color={type.color}
                        size={40}
                      />
                    }
                    title={meter.name}
                    subtitle={
                      meter.counterparty?.name ||
                      (meter.personal_account ? `Рахунок ${meter.personal_account}` : undefined)
                    }
                    trailing={
                      <>
                        <Amount>
                          {meter.last_reading_value !== undefined &&
                          meter.last_reading_value !== null &&
                          meter.last_reading_date
                            ? `${fmtNumber(meter.last_reading_value)} ${unitLabel(meter.unit)}`
                            : "—"}
                        </Amount>
                        {debt > 0 ? (
                          <Debt>
                            Борг {formatMoney(debt, meter.currency, language)}
                          </Debt>
                        ) : (
                          <Meta>
                            {formatMoney(meter.tariff * 100, meter.currency, language)}
                            {" / "}
                            {unitLabel(meter.unit)}
                          </Meta>
                        )}
                      </>
                    }
                    chevron
                  />
                );
              })}
            </Group>
          </Section>
        ))}

        {!isLoading && meters.length === 0 && (
          <Empty pose="komunalka" title="Світло, вода, газ" action={{ label: "Додати послугу", onClick: () => setCreating(true) }}>
            Додайте першу послугу й вносьте показники щомісяця: Гасик порахує, скільки платити.
          </Empty>
        )}
        {!isLoading && meters.length > 0 && shown === 0 && (
          <NothingFound />
        )}
      </Body>

      <ConfirmSheet
        open={groupingOpen}
        onOpenChange={setGroupingOpen}
        message="Групувати лічильники"
        actions={METER_GROUPINGS.map((g) => ({
          label: g.value === grouping ? `✓ ${g.label}` : g.label,
          onSelect: () => setGrouping(g.value),
        }))}
      />
      {entering && <ReadingsSheet open onOpenChange={setEntering} meters={meters} />}
      {creating && (
        <MeterFormSheet
          open={creating}
          onOpenChange={(open) => !open && setCreating(false)}
        />
      )}
    </Page>
  );
}
