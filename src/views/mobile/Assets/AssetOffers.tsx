import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";

import { AskRow } from "../../../mobile/ui/AskRow";
import { Group, Section } from "../../../mobile/ui/Group";
import { getAssetOffersApi, skipAssetOfferApi, type AssetOffer } from "../../../services/apiAssets";
import { AssetFormSheet } from "./AssetFormSheet";

/** Після чека на техніку чи меблі: додати річ в активи, щоб памʼятати гарантію. */
export function AssetOffers({ transactionId }: { transactionId: string }) {
  const queryClient = useQueryClient();
  const [adding, setAdding] = useState<AssetOffer | null>(null);
  const { data: offers = [] } = useQuery({
    queryKey: ["asset-offers", transactionId],
    queryFn: () => getAssetOffersApi(transactionId),
    retry: false,
  });
  const skip = useMutation({
    mutationFn: skipAssetOfferApi,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["asset-offers"] }),
    onError: () => toast.error("Не вдалося зберегти відповідь"),
  });

  if (offers.length === 0) return null;
  return (
    <Section title="Додати в активи?">
      <Group>
        {offers.map((offer) => (
          <AskRow
            key={offer.name + offer.price}
            title={offer.name}
            subtitle="Нагадаємо, коли скінчиться гарантія"
            yes="Додати"
            disabled={skip.isPending}
            onYes={() => setAdding(offer)}
            onNo={() => skip.mutate(offer)}
          />
        ))}
      </Group>
      {adding && <AssetFormSheet open offer={adding} onOpenChange={(open) => !open && setAdding(null)} />}
    </Section>
  );
}
