import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { HiCheck } from "react-icons/hi2";
import toast from "react-hot-toast";

import { saveRiskApi, type AssetClass, type InvestSlice } from "../../../services/apiInvest";
import { Footnote } from "../../../mobile/ui/Field";
import { Group, Meta, Row, Section } from "../../../mobile/ui/Group";
import { PrimaryButton, Sheet, SheetTextButton } from "../../../mobile/ui/Sheet";
import { CLASS_COLOR, percent } from "./format";
import { Dot, Lead, ShareBar, Stack } from "./parts";
import { showError, usePlan, useRefreshInvest } from "./useInvest";

// П'ять запитань про ризик. Наприкінці — не бал, а готовий розподіл: скільки в
// облігації, скільки в акції. Його можна прийняти або залишити свій.

const QUESTIONS: { title: string; answers: string[] }[] = [
  { title: "Коли ці гроші можуть знадобитися?", answers: ["Протягом двох років", "Через 3–5 років", "Не раніше ніж за 5 років"] },
  { title: "Чи є запас на кілька місяців життя?", answers: ["Ще ні", "На 2–3 місяці", "На пів року й більше"] },
  { title: "Портфель за місяць подешевшав на 20%. Що зробите?", answers: ["Продам, щоб не втратити більше", "Зачекаю", "Докуплю дешевше"] },
  { title: "Що вам ближче?", answers: ["Невеликий, але надійний дохід", "Щось посередині", "Більший дохід, навіть якщо інколи буде мінус"] },
  { title: "Чи інвестували раніше?", answers: ["Ні, це вперше", "Маю депозити або ОВДП", "Маю акції чи криптовалюту"] },
];

// eslint-disable-next-line react-refresh/only-export-components
export const CLASS_NAME: Record<AssetClass, string> = {
  bonds: "Облігації",
  stocks: "Акції та ETF",
  crypto: "Криптовалюта",
  cash: "Гроші",
  deposits: "Депозити",
  funds: "Фонди",
  metals: "Метали",
  property: "Нерухомість",
  other: "Інше",
};

// eslint-disable-next-line react-refresh/only-export-components
export const targetSlices = (target: Partial<Record<AssetClass, number>>): InvestSlice[] =>
  (Object.entries(target) as [AssetClass, number][])
    .sort((a, b) => b[1] - a[1])
    .map(([key, share]) => ({ key, name: CLASS_NAME[key], value: String(share), share: String(share) }));

export function RiskSheet({ onClose }: { onClose: () => void }) {
  const refresh = useRefreshInvest();
  const { data: plan } = usePlan("");
  const [answers, setAnswers] = useState<number[]>([]);
  const step = answers.length;
  const done = step === QUESTIONS.length;

  // Те саме правило, що й на сервері: він однаково рахує профіль сам.
  const score = answers.reduce((a, b) => a + b, 0);
  const code = answers[0] === 0 || answers[1] === 0 || score <= 3 ? "careful" : score >= 8 ? "bold" : "balanced";
  const profile = plan?.profiles.find((p) => p.code === code);
  const slices = profile ? targetSlices(profile.target) : [];

  const save = useMutation({
    mutationFn: (useTargets: boolean) => saveRiskApi(answers, useTargets),
    onSuccess: async () => {
      await refresh();
      toast.success("Профіль збережено");
      onClose();
    },
    onError: showError("Не вдалося зберегти відповіді"),
  });

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={done ? "Ваш профіль" : `Запитання ${step + 1} з ${QUESTIONS.length}`}
      trailing={
        step > 0 ? (
          <SheetTextButton type="button" onClick={() => setAnswers(answers.slice(0, -1))}>
            Назад
          </SheetTextButton>
        ) : undefined
      }
      footer={
        done ? (
          <PrimaryButton type="button" disabled={save.isPending || !profile} onClick={() => save.mutate(true)}>
            Взяти такий розподіл
          </PrimaryButton>
        ) : undefined
      }
    >
      {!done ? (
        <Section title={QUESTIONS[step].title}>
          <Group>
            {QUESTIONS[step].answers.map((text, i) => (
              <Row
                key={text}
                onClick={() => setAnswers([...answers, i])}
                title={text}
                trailing={plan?.answers?.[step] === i ? <HiCheck size={20} color="var(--m-label-3)" aria-label="Минула відповідь" /> : undefined}
              />
            ))}
          </Group>
        </Section>
      ) : (
        profile && (
          <>
            <Lead>
              <strong>{profile.name}.</strong> {profile.text}
            </Lead>
            <Stack $gap={8}>
              <ShareBar slices={slices} />
              <Group>
                {slices.map((s) => (
                  <Row key={s.key} leading={<Dot style={{ background: CLASS_COLOR[s.key as AssetClass] }} />} title={s.name} trailing={<Meta>{percent(s.share, 0)}</Meta>} />
                ))}
              </Group>
            </Stack>
            <Section>
              {plan?.has_targets && (
                <Group>
                  <Row onClick={() => save.mutate(false)} disabled={save.isPending} title={<span style={{ color: "var(--m-accent)" }}>Залишити теперішній розподіл</span>} />
                </Group>
              )}
              <Footnote>Це орієнтир, а не порада щось купити. Частки можна змінити будь-коли.</Footnote>
            </Section>
          </>
        )
      )}
    </Sheet>
  );
}
