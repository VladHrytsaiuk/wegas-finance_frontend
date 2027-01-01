import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";

import { AskRow } from "../../../mobile/ui/AskRow";
import { Group, Section } from "../../../mobile/ui/Group";
import { skipAssetOfferApi } from "../../../services/apiAssets";
import { getBookOffersApi, type BookOffer } from "../../../services/apiBooks";
import { BookSheet } from "./BookSheet";

/** Після чека з книгарні: поставити куплене на полицю. */
export function BookOffers({ transactionId }: { transactionId: string }) {
  const queryClient = useQueryClient();
  const [adding, setAdding] = useState<BookOffer | null>(null);
  const { data: offers } = useQuery({ queryKey: ["book-offers", transactionId], queryFn: () => getBookOffersApi(transactionId), retry: false });
  const skip = useMutation({
    mutationFn: skipAssetOfferApi,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["book-offers"] }),
    onError: () => toast.error("Не вдалося зберегти відповідь"),
  });
  if (!offers?.length && !adding) return null;

  return (
    <Section title="Додати в бібліотеку?">
      <Group>
        {(offers ?? []).map((offer) => (
          <AskRow key={offer.name} title={offer.name} yes="Додати" disabled={skip.isPending} onYes={() => setAdding(offer)} onNo={() => skip.mutate({ ...offer, type: "", store: "" })} />
        ))}
      </Group>
      {adding && (
        <BookSheet
          draft={{ title: adding.name, price: adding.price, currency: adding.currency, purchase_date: adding.date, transaction_id: adding.transaction_id, item: adding.name }}
          onClose={() => setAdding(null)}
        />
      )}
    </Section>
  );
}
