import { type ReactNode } from "react";
import { Link } from "react-router-dom";
import { HiChevronRight, HiOutlineExclamationTriangle, HiOutlineInformationCircle, HiXMark } from "react-icons/hi2";
import styled from "styled-components";

import type { InvestAttention, InvestOperation, InvestPayout } from "../../../services/apiInvest";
import { desk } from "../../../desktop/pane";
import { Amount, Group, Meta, Row } from "../../../mobile/ui/Group";
import { exact, monthText, PAYOUT_NAME, quantity, shortDay } from "./format";
import { OperationTile } from "./parts";
import { useSaveInvestSettings } from "./useInvest";

// Рядки, спільні для кількох екранів: операція, виплата, підказка.

const Warn = styled(Meta)`
  color: var(--m-warn);
`;

/** Скільки пройшло: гроші, а де їх немає — кількість. */
// eslint-disable-next-line react-refresh/only-export-components
export function operationAmount(op: InvestOperation) {
  const inMoney = Number(op.amount) !== 0 && !["swap", "coins_in", "coins_out", "staking", "split"].includes(op.type) && !(op.type === "transfer" && op.instrument_id);
  if (inMoney) return `${op.direction === "in" ? "+" : ""}${exact(op.amount, op.currency)}`;
  if (op.type === "split") return `×${quantity(op.ratio)}`;
  if (op.type === "swap") return `+${quantity(op.to_quantity, op.to_unit)}`;
  return Number(op.quantity) ? `${op.direction === "in" ? "+" : ""}${quantity(op.quantity, op.unit)}` : "";
}

/** of — на чиєму екрані рядок: там повторювати назву цього активу чи рахунку зайве. */
export function OperationRow({ op, of }: { op: InvestOperation; of?: "asset" | "account" }) {
  const amount = operationAmount(op);
  const counted = Number(op.quantity) > 0 && Number(op.amount) !== 0 && op.unit !== op.currency;
  const named = op.instrument_name && of !== "asset";
  const what = [
    op.type === "swap" ? (named ? `Обмін на ${op.to_name}` : `${op.instrument_name} на ${op.to_name}`) : named && op.title,
    op.type === "fx" && `на ${exact(op.to_amount, op.to_currency)}`,
    counted && op.instrument_name && quantity(op.quantity, op.unit),
    !op.instrument_name && of !== "account" && (op.to_account_name ? `${op.account_name} → ${op.to_account_name}` : op.account_name),
    shortDay(op.date),
  ];
  const incoming = op.direction === "in";
  return (
    <Row
      to={`/investments/operations/${op.id}`}
      leading={<OperationTile type={op.type} incoming={incoming} />}
      title={named ? op.instrument_name : op.title}
      subtitle={what.filter(Boolean).join(", ")}
      trailing={
        <>
          <Amount $tone={incoming ? "income" : "default"}>{amount}</Amount>
          {op.issue && <Warn>Перевірте</Warn>}
        </>
      }
    />
  );
}

/** Операції з підписами місяців. */
export function OperationMonths({ items }: { items: InvestOperation[] }) {
  const months = [...new Set(items.map((op) => op.date.slice(0, 7)))];
  return (
    <>
      {months.map((month) => (
        <Month key={month} title={monthText(month)}>
          <Group>
            {items
              .filter((op) => op.date.startsWith(month))
              .map((op) => (
                <OperationRow key={op.id} op={op} />
              ))}
          </Group>
        </Month>
      ))}
    </>
  );
}

const MonthBox = styled.section`
  h2 {
    margin: 0 0 4px;
    font-size: 15px;
    font-weight: 600;
    color: var(--m-label-2);

    ${desk} {
      font-size: 14px;
    }
  }
`;
export const Month = ({ title, children }: { title: string; children: ReactNode }) => (
  <MonthBox>
    <h2>{title}</h2>
    {children}
  </MonthBox>
);

/** dated — рядок стоїть під підписом свого місяця, тож рік повторювати не треба. */
export function PayoutRow({ payout, onConfirm, withName = true, dated }: { payout: InvestPayout; onConfirm?: (payout: InvestPayout) => void; withName?: boolean; dated?: boolean }) {
  const name = PAYOUT_NAME[payout.kind];
  const day = dated ? shortDay(payout.date).replace(/ \d{4}$/, "") : shortDay(payout.date);
  const due = payout.status === "overdue";
  const received = payout.status === "received";
  return (
    <Row
      onClick={due && onConfirm ? () => onConfirm(payout) : undefined}
      to={received ? `/investments/operations/${payout.operation_id}` : due && onConfirm ? undefined : withName ? `/investments/portfolio/${payout.instrument_id}` : undefined}
      leading={<OperationTile type={payout.kind} incoming={received} />}
      title={withName ? payout.name : name}
      subtitle={[withName && name, payout.status === "forecast" ? `орієнтовно ${day}` : day].filter(Boolean).join(", ")}
      trailing={
        <>
          <Amount $tone={received ? "income" : payout.status === "forecast" ? "muted" : "default"}>
            {payout.status === "forecast" ? "≈ " : received ? "+" : ""}
            {exact(payout.amount, payout.currency)}
          </Amount>
          {due && onConfirm && <Meta style={{ color: "var(--m-accent)" }}>Прийшли?</Meta>}
        </>
      }
    />
  );
}

// ---------- підказки ----------

const Hint = styled.li`
  position: relative;
  display: flex;
  align-items: flex-start;
  gap: 4px;

  & + & {
    border-top: 1px solid var(--m-separator);
  }

  & > a {
    display: flex;
    flex: 1;
    min-width: 0;
    align-items: flex-start;
    gap: 12px;
    padding: 12px 0;
    color: inherit;
    text-decoration: none;
  }

  @media (hover: hover) {
    & > a:hover strong {
      color: var(--m-accent);
    }
  }

  strong {
    display: block;
    font-size: 16px;
    font-weight: 600;
    line-height: 1.3;
  }

  small {
    display: block;
    margin-top: 2px;
    font-size: 14px;
    line-height: 1.4;
    color: var(--m-label-2);
    text-wrap: pretty;
  }

  svg {
    flex-shrink: 0;
  }

  ${desk} {
    strong {
      font-size: 15px;
    }

    small {
      font-size: 13px;
    }
  }
`;

const Close = styled.button`
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 44px;
  height: 44px;
  margin-right: -12px;
  border: none;
  background: none;
  color: var(--m-label-2);
  cursor: pointer;

  &:hover {
    color: var(--m-label);
  }
`;

const HintList = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;
`;

/** Куди веде підказка. */
const target = (action: string) => {
  const [name, id] = action.split(":");
  const base = "/investments";
  switch (name) {
    case "payouts":
      return `${base}/payouts`;
    case "import":
      return `${base}/sources/${id}`;
    case "connections":
      return `${base}/sources`;
    case "problems":
      return `${base}/operations?problems=1`;
    case "link":
      return `${base}/operations/${id}`;
    case "tax":
      return `${base}/taxes?year=${id}`;
    case "quotes":
      return `${base}/settings`;
    case "plan":
      return `${base}/plan`;
    case "instrument":
      return `${base}/portfolio/${id}`;
    default:
      return `${base}/analytics`;
  }
};

/** Що потребує уваги: важливе — з трикутником, поради можна сховати назавжди. */
export function AttentionList({ items }: { items: InvestAttention[] }) {
  const save = useSaveInvestSettings();
  return (
    <HintList>
      {items.map((x) => (
        <Hint key={x.key}>
          <Link to={target(x.action)}>
            {x.level === "warn" ? (
              <HiOutlineExclamationTriangle size={22} color="var(--m-warn)" aria-hidden="true" />
            ) : (
              <HiOutlineInformationCircle size={22} color="var(--m-label-2)" aria-hidden="true" />
            )}
            <span style={{ flex: 1, minWidth: 0 }}>
              <strong>{x.title}</strong>
              <small>{x.text}</small>
            </span>
            {x.level === "warn" && <HiChevronRight size={16} color="var(--m-label-3)" style={{ marginTop: 3 }} aria-hidden="true" />}
          </Link>
          {x.level === "info" && (
            <Close type="button" aria-label={`Сховати: ${x.title}`} disabled={save.isPending} onClick={() => save.mutate({ dismiss_hint: x.key })}>
              <HiXMark size={18} aria-hidden="true" />
            </Close>
          )}
        </Hint>
      ))}
    </HintList>
  );
}
