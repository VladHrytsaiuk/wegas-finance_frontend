import { Amount, Meta, Row } from "./Group";
import { useTxRow, type TxRowProps } from "./useTxRow";

// Рядок операції: витрати звичайним текстом, акцентом лише доходи.
export function TxRow(props: TxRowProps) {
  const row = useTxRow(props);
  // Без контрагента в назві стоїть категорія, а що саме оплачено, видно лише з
  // опису (для операцій із банку це назва закладу).
  const subtitle = props.subtitle ?? [row.kind || row.note, row.account].filter(Boolean).join(" · ");

  return (
    <Row
      to={`/transactions/${props.transaction.id}`}
      leading={row.tile}
      title={row.title}
      subtitle={subtitle}
      trailing={
        <>
          <Amount $tone={row.tone}>{row.amount}</Amount>
          {(props.showTime || props.showDay) && <Meta>{props.showDay ? row.day : row.time}</Meta>}
        </>
      }
    />
  );
}
