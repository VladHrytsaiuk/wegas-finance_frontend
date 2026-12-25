import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { HiOutlineMinus, HiOutlinePlus } from "react-icons/hi2";
import toast from "react-hot-toast";
import styled from "styled-components";

import { saveTargetsApi, type AssetClass, type InvestPlan } from "../../../services/apiInvest";
import { Footnote } from "../../../mobile/ui/Field";
import { Group, Row, Section } from "../../../mobile/ui/Group";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { CLASS_COLOR } from "./format";
import { Dot, ShareBar } from "./parts";
import { CLASS_NAME, targetSlices } from "./RiskSheet";
import { showError, useRefreshInvest } from "./useInvest";

// Бажаний розподіл. Крок — 5%, разом має вийти рівно 100%.

const STEP = 5;

const Stepper = styled.span`
  display: flex;
  align-items: center;
  gap: 4px;

  output {
    min-width: 48px;
    text-align: center;
    font-variant-numeric: tabular-nums;
  }

  button {
    display: grid;
    place-items: center;
    width: 44px;
    height: 36px;
    border: none;
    border-radius: 10px;
    background: var(--m-surface-2);
    color: var(--m-label);
    cursor: pointer;

    @media (hover: hover) {
      &:hover:not(:disabled) {
        background: var(--m-fill);
      }
    }

    &:disabled {
      color: var(--m-label-3);
      cursor: default;
    }
  }
`;

export function TargetsSheet({ plan, onClose }: { plan: InvestPlan; onClose: () => void }) {
  const refresh = useRefreshInvest();
  const [shares, setShares] = useState<Partial<Record<AssetClass, number>>>(() => Object.fromEntries(plan.rows.filter((r) => Number(r.target) > 0).map((r) => [r.class, Number(r.target)])));
  const total = Object.values(shares).reduce((sum, n) => sum + n, 0);
  const left = Math.round((100 - total) * 100) / 100;
  const set = (key: AssetClass, value: number) => setShares({ ...shares, [key]: Math.max(0, Math.min(100, value)) });

  const save = useMutation({
    mutationFn: () => saveTargetsApi(Object.entries(shares).filter(([, share]) => share > 0).map(([key, share]) => ({ class: key, share: String(share) }))),
    onSuccess: async () => {
      await refresh();
      toast.success("Розподіл збережено");
      onClose();
    },
    onError: showError("Не вдалося зберегти розподіл"),
  });

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title="Бажаний розподіл"
      footer={
        <PrimaryButton type="button" disabled={left !== 0 || save.isPending} onClick={() => save.mutate()}>
          {left === 0 ? "Зберегти" : left > 0 ? `Розподіліть ще ${left}%` : `Зайві ${-left}%`}
        </PrimaryButton>
      }
    >
      <ShareBar slices={targetSlices(shares)} />
      <Section>
        <Group>
          {(Object.keys(CLASS_NAME) as AssetClass[]).map((key) => {
            const share = shares[key] ?? 0;
            return (
              <Row
                key={key}
                leading={<Dot style={{ background: CLASS_COLOR[key] }} />}
                title={CLASS_NAME[key]}
                trailing={
                  <Stepper>
                    <button type="button" aria-label={`${CLASS_NAME[key]}: менше`} disabled={share === 0} onClick={() => set(key, share - STEP)}>
                      <HiOutlineMinus size={18} aria-hidden="true" />
                    </button>
                    <output aria-live="polite">{share}%</output>
                    <button type="button" aria-label={`${CLASS_NAME[key]}: більше`} disabled={share === 100} onClick={() => set(key, share + STEP)}>
                      <HiOutlinePlus size={18} aria-hidden="true" />
                    </button>
                  </Stepper>
                }
              />
            );
          })}
        </Group>
        <Footnote>Готові варіанти підкаже опитування «Який ризик вам комфортний».</Footnote>
      </Section>
    </Sheet>
  );
}
