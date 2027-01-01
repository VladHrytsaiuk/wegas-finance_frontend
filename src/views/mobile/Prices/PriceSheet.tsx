import { format } from "date-fns";
import { uk } from "date-fns/locale";
import styled from "styled-components";

import { Footnote } from "../../../mobile/ui/Field";
import { Amount, Group, Row, Section } from "../../../mobile/ui/Group";
import { Sheet } from "../../../mobile/ui/Sheet";
import type { PriceItem } from "../../../services/apiPrices";
import { changeText, packChange, perText, sizeText } from "./prices";

const Name = styled.p`
  margin: 0;
  padding: 0 4px;
  font-size: 20px;
  line-height: 1.25;
  font-weight: 650;
  letter-spacing: -0.02em;
  overflow-wrap: anywhere;
`;

interface PriceSheetProps {
  item: PriceItem;
  /** «Рік тому». */
  then: string;
  money: (minor: number) => string;
  onClose: () => void;
}

/** Один товар: скільки коштував, скільки тепер і з яких покупок це видно. */
export function PriceSheet({ item, then, money, onClose }: PriceSheetProps) {
  const pack = packChange(item);
  const size = (value?: number) => (pack && value && item.unit ? `упаковка ${sizeText(value, item.unit)}` : undefined);
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()} title="Ціна товару" cancelLabel="Закрити">
      <Name>{item.name}</Name>
      <Group>
        <Row title={`${then}${perText(item)}`} subtitle={size(item.was_size)} trailing={<Amount>{money(item.was)}</Amount>} />
        <Row title={`Тепер${perText(item)}`} subtitle={size(item.now_size)} trailing={<Amount>{money(item.now)}</Amount>} />
        <Row title={pack ? "Зміна за ту саму кількість" : "Зміна"} trailing={<Amount>{changeText(item.change)}</Amount>} />
      </Group>
      <Footnote>Якщо товар купували кілька разів, тут середня ціна за три місяці.</Footnote>
      <Section title="Покупки">
        <Group>
          {item.points.map((p, i) => (
            <Row
              key={`${p.date}-${i}`}
              title={format(p.date, "d MMMM yyyy", { locale: uk })}
              subtitle={p.store || undefined}
              trailing={<Amount>{money(p.price)}</Amount>}
            />
          ))}
        </Group>
      </Section>
    </Sheet>
  );
}
