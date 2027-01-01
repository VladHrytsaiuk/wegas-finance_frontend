import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { HiOutlineChartBar } from "react-icons/hi2";
import styled from "styled-components";

import type { UtilityReading } from "../../../types";
import { getMeterById, patchUtilityReading } from "../../../services/apiUtility";
import { useSettings } from "../../../context/SettingsContext";
import { usePageTitle } from "../../../hooks/usePageTitle";
import { useUtilityReadings } from "../../../hooks/Utility/useUtility";
import { formatMoney } from "../../../utils/helpers";
import { Amount, Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { ConfirmSheet, type ConfirmAction } from "../../../mobile/ui/ConfirmSheet";
import { ScreenState } from "../../../mobile/ui/Loader";
import { NavBar, NavButton } from "../../../mobile/ui/NavBar";
import { Tile } from "../../../mobile/ui/Tile";
import { AddSheet } from "../AddSheet/AddSheet";
import { emptyInitial } from "../AddSheet/editState";
import { minorToInput } from "../AddSheet/items";
import { MeterFormSheet } from "./MeterFormSheet";
import { ReadingSheet } from "./ReadingSheet";
import { unusualUse, valueText } from "./usage";
import {
  dateLabel,
  fmtNumber,
  meterDebt,
  serviceType,
  unitLabel,
  unpaidTotal,
} from "./utility";
import { ActionButton, Actions, Body, DetailHero, Page } from "../../../mobile/ui/Page";
import { Empty } from "../../../mobile/ui/Empty";

// Один лічильник: борг, останній показник, тариф, історія показників, оплата
// (звичайною панеллю «+» з боргом) і видалення показника.

const Tone = styled.span<{ $tone: "debt" | "ok" }>`
  font-size: 14px;
  color: ${(p) => (p.$tone === "debt" ? "var(--m-warn)" : "var(--m-accent)")};
`;

type Paying = { kind: "one"; reading: UtilityReading } | { kind: "all" };

export default function MobileMeter() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { language } = useSettings();
  const { readings, removeReading } = useUtilityReadings(id);
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [paying, setPaying] = useState<Paying | null>(null);
  const [active, setActive] = useState<UtilityReading | null>(null);
  const [deleting, setDeleting] = useState<UtilityReading | null>(null);

  const { data: meter, isLoading } = useQuery({
    queryKey: ["utilityMeter", id],
    queryFn: () => getMeterById(id),
    enabled: !!id,
    retry: false,
  });
  usePageTitle(meter?.name ?? "Комуналка");

  const back = () => navigate("/utility");

  if (!meter) {
    return (
      <Page>
        <NavBar backLabel="Комуналка" onBack={back} />
        <ScreenState detail loading={isLoading}>Лічильник не знайдено</ScreenState>
      </Page>
    );
  }

  const type = serviceType(meter.type);
  const totalDebt = unpaidTotal(readings);
  const money = (minor: number) => formatMoney(minor, meter.currency, language);
  const lastReading = readings[0];
  // Чи звичне споживання за останній проміжок між показниками.
  const beforeLast = lastReading && readings.find((r) => r.date < lastReading.date);
  const odd = beforeLast && lastReading.diff > 0 ? unusualUse(meter, readings, beforeLast.date, lastReading.date, lastReading.diff) : null;
  const canPayAll = totalDebt > 0 && !!meter.counterparty_id;
  const unit = unitLabel(meter.unit);
  // Перший показник лише задає початок відліку: за нього нічого не нараховано.
  const isBaseline = (r: UtilityReading) => !r.diff && !r.calculated_cost;

  const refresh = () => {
    for (const key of [
      "utilityReadings",
      "utilityMeters",
      "utilityMeter",
      "counterparties",
      "accounts",
      "transactions",
      "stats",
      "budgets",
    ]) {
      queryClient.invalidateQueries({ queryKey: [key] });
    }
  };

  // Після операції оплати показники відмічаються оплаченими й прив'язуються до неї.
  const markPaid = async (transactionId: string) => {
    const targets =
      paying?.kind === "one"
        ? [paying.reading]
        : readings.filter((r) => !r.is_paid);
    try {
      await Promise.all(
        targets.map((r) =>
          patchUtilityReading(r.id, {
            is_paid: true,
            payment_transaction_id: transactionId,
          }),
        ),
      );
    } catch {
      toast.error("Оплату проведено, але показники не вдалося відмітити");
    }
    refresh();
  };

  const payPrefill = () => {
    const amount =
      paying?.kind === "one" ? paying.reading.calculated_cost : totalDebt;
    return {
      ...emptyInitial(),
      kind: "debt" as const,
      debtType: "debt_repay" as const,
      counterpartyId: meter.counterparty_id ?? "",
      amount: minorToInput(amount),
      note:
        paying?.kind === "one"
          ? `Оплата ${meter.name}: показник ${paying.reading.value}`
          : `Повна оплата заборгованості: ${meter.name}`,
    };
  };

  const readingActions = (r: UtilityReading): ConfirmAction[] => {
    const paymentTx = r.payment_transaction_id || (r.is_paid ? r.transaction_id : null);
    return [
      ...(!r.is_paid && r.calculated_cost > 0 && meter.counterparty_id
        ? [{ label: "Оплатити", onSelect: () => setPaying({ kind: "one", reading: r }) }]
        : []),
      ...(r.transaction_id
        ? [{ label: "Відкрити нарахування", onSelect: () => navigate(`/transactions/${r.transaction_id}`) }]
        : []),
      ...(paymentTx
        ? [{ label: "Відкрити оплату", onSelect: () => navigate(`/transactions/${paymentTx}`) }]
        : []),
      { label: "Видалити показник", destructive: true, onSelect: () => setDeleting(r) },
    ];
  };

  return (
    <Page>
      <NavBar
        backLabel="Комуналка"
        onBack={back}
        trailing={
          <span style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <NavButton
              type="button"
              aria-label="Аналітика лічильника"
              onClick={() => navigate(`/utility/${meter.id}/analytics`)}
            >
              <HiOutlineChartBar size={24} />
            </NavButton>
            <NavButton type="button" onClick={() => setEditing(true)}>
              Змінити
            </NavButton>
          </span>
        }
      />
      <Body>
        <DetailHero
          tile={<Tile icon={<type.Icon size={26} />} color={type.color} size={48} />}
          title={meter.name}
          meta={[
            meter.name.trim().toLowerCase() !== type.label.toLowerCase() && type.label,
            meter.counterparty?.name,
            meter.asset?.name,
            meter.personal_account && `рахунок ${meter.personal_account}`,
          ]
            .filter(Boolean)
            .join(" · ")}
          amount={totalDebt > 0 ? money(totalDebt) : undefined}
          note={totalDebt > 0 ? "Борг за показниками" : "Боргу за показниками немає"}
        />

        <Actions>
          {canPayAll && (
            <ActionButton $primary onClick={() => setPaying({ kind: "all" })}>
              Оплатити борг
            </ActionButton>
          )}
          <ActionButton $primary={!canPayAll} onClick={() => setAdding(true)}>
            Внести показник
          </ActionButton>
        </Actions>

        <Group>
          {meterDebt(meter) > 0 && meterDebt(meter) !== totalDebt && (
            <Row
              title="Борг перед постачальником"
              subtitle="разом з іншими його лічильниками"
              trailing={<Tone $tone="debt">{money(meterDebt(meter))}</Tone>}
            />
          )}
          <Row
            title="Останній показник"
            subtitle={lastReading ? dateLabel(lastReading.date) : "Даних ще немає"}
            trailing={
              lastReading
                ? `${valueText(lastReading.value, lastReading.value_night)} ${unit}`
                : "—"
            }
          />
          {odd && (
            <Row
              title={<span style={{ color: "var(--m-warn)" }}>{odd.more ? "Більше, ніж звично" : "Менше, ніж звично"}</span>}
              subtitle={odd.text}
              wrapSubtitle
            />
          )}
          <Row
            title={meter.two_zone ? "Тариф вдень" : "Тариф"}
            subtitle={`за 1 ${unit}`}
            trailing={money(meter.tariff * 100)}
          />
          {meter.two_zone && <Row title="Тариф уночі" subtitle={`за 1 ${unit}`} trailing={money((meter.tariff_night ?? 0) * 100)} />}
          {!!meter.fixed_fee && <Row title="Доставка" subtitle="щомісяця" trailing={money(meter.fixed_fee)} />}
          {!!meter.subsidy && <Row title="Субсидія" subtitle="щомісяця" trailing={`−${money(meter.subsidy)}`} />}
        </Group>

        <Section caption={`Історія · ${readings.length}`}>
          {readings.length === 0 ? (
            <Empty>Показників ще немає. Внесіть перший.</Empty>
          ) : (
            <Group>
              {readings.map((r) => (
                <Row
                  key={r.id}
                  onClick={() => setActive(r)}
                  title={`${valueText(r.value, r.value_night)} ${unit}`}
                  wrapSubtitle
                  subtitle={
                    isBaseline(r)
                      ? dateLabel(r.date)
                      : [
                          `${dateLabel(r.date)} · ${fmtNumber(r.diff - (r.diff_night ?? 0), 3)} × ${fmtNumber(r.tariff_at_date || meter.tariff, 4)}`,
                          r.value_night != null && `ніч ${fmtNumber(r.diff_night, 3)} × ${fmtNumber(r.tariff_night, 4)}`,
                          !!r.fixed_fee && `доставка ${money(r.fixed_fee)}`,
                          !!r.subsidy && `субсидія −${money(r.subsidy)}`,
                        ]
                          .filter(Boolean)
                          .join(", ")
                  }
                  trailing={
                    isBaseline(r) ? (
                      <Meta>Точка відліку</Meta>
                    ) : (
                      <>
                        <Amount>{money(r.calculated_cost)}</Amount>
                        <Tone $tone={r.is_paid ? "ok" : "debt"}>
                          {r.is_paid ? "Оплачено" : "Борг"}
                        </Tone>
                      </>
                    )
                  }
                  chevron
                />
              ))}
            </Group>
          )}
        </Section>
      </Body>

      <ConfirmSheet
        open={!!active}
        onOpenChange={(open) => !open && setActive(null)}
        message={active ? `${valueText(active.value, active.value_night)} ${unit} · ${dateLabel(active.date)}` : ""}
        actions={active ? readingActions(active) : []}
      />
      <ConfirmSheet
        open={!!deleting}
        onOpenChange={(open) => !open && setDeleting(null)}
        message="Видалити показник? Разом з ним буде видалено нарахування боргу й оплату (гроші повернуться на рахунок)."
        actions={[
          {
            label: "Видалити показник",
            destructive: true,
            onSelect: () => deleting && removeReading(deleting.id),
          },
        ]}
      />
      {adding && (
        <ReadingSheet
          open={adding}
          onOpenChange={(open) => !open && setAdding(false)}
          meter={meter}
        />
      )}
      {editing && (
        <MeterFormSheet
          open={editing}
          onOpenChange={(open) => !open && setEditing(false)}
          meter={meter}
          readingsCount={readings.length}
          onDeleted={back}
        />
      )}
      {paying && (
        <AddSheet
          open
          onOpenChange={(open) => {
            if (!open) {
              setPaying(null);
              refresh();
            }
          }}
          onUpload={() => undefined}
          title={meter.name}
          prefill={payPrefill()}
          preferCurrency={meter.currency}
          onCreated={markPaid}
        />
      )}
    </Page>
  );
}
