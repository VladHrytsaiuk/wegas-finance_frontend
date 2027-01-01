import { format } from "date-fns";
import { uk } from "date-fns/locale";

import { Footnote } from "../../../mobile/ui/Field";
import { Amount, Group, Row } from "../../../mobile/ui/Group";
import { Sheet } from "../../../mobile/ui/Sheet";
import type { ShoppingItem, ShoppingOffer, ShoppingPrice } from "../../../services/apiShopping";
import { formatMoney } from "../../../utils/helpers";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: ShoppingItem[];
  prices: ShoppingPrice[];
  language: string;
}

/** Звідки взялась орієнтовна сума: остання ціна кожного товару і де він коштував менше. */
export function PricesSheet({ open, onOpenChange, items, prices, language }: Props) {
  const day = (at: number) => format(new Date(at), "d MMMM", { locale: uk });
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title="Ціни з ваших чеків" hideCancel>
      <Group>
        {items.map((item) => {
          const price = prices.find((p) => p.item_id === item.id);
          if (!price) return <Row key={item.id} title={item.name} subtitle="У чеках ще не було" />;
          const money = (minor: number) => formatMoney(minor, price.currency, language);
          const cost = (o: ShoppingOffer) => (o.per ? `${money(o.per)} за 1 ${o.unit}` : money(o.price));
          return (
            <Row
              key={item.id}
              title={item.name}
              wrapSubtitle
              subtitle={
                <>
                  {[price.last.product, price.last.store, day(price.last.date)].filter(Boolean).join(", ")}
                  {price.last.per ? `: ${cost(price.last)}` : ""}
                  {price.cheaper && (
                    <span style={{ display: "block", color: "var(--m-accent)" }}>
                      Дешевше: {price.cheaper.store}, {cost(price.cheaper)}, {day(price.cheaper.date)}
                    </span>
                  )}
                </>
              }
              trailing={<Amount>{money(price.total)}</Amount>}
            />
          );
        })}
      </Group>
      <Footnote>Остання ціна кожного товару. Сьогодні в магазині вона може бути іншою.</Footnote>
    </Sheet>
  );
}
