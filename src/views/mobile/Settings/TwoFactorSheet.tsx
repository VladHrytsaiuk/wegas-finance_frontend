import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { HiOutlineArrowTopRightOnSquare, HiOutlineDocumentDuplicate } from "react-icons/hi2";
import { isAxiosError } from "axios";
import toast from "react-hot-toast";
import styled from "styled-components";

import { useIsMobile } from "../../../hooks/useIsMobile";
import { Hasyk } from "../../../mobile/ui/Hasyk";
import { Footnote, RowInput } from "../../../mobile/ui/Field";
import { Group, Row, Section } from "../../../mobile/ui/Group";
import { ActivityIndicator } from "../../../mobile/ui/Loader";
import { PrimaryButton, Sheet } from "../../../mobile/ui/Sheet";
import { beginTwoFactorApi, disableTwoFactorApi, enableTwoFactorApi } from "../../../services/apiAuth";
import { qrCode } from "../../../utils/qr";

// Вхід із кодом: пароль плюс шість цифр із застосунку (Паролі, Google
// Authenticator). Резервні коди показуємо раз — на випадок, коли телефону немає.

const Code = styled.div`
  display: grid;
  justify-items: center;
  gap: 12px;

  svg {
    width: 200px;
    height: 200px;
    padding: 12px;
    border-radius: 14px;
    /* Камера читає лише темне на світлому, тож у темній темі тло теж біле. */
    background: #fff;
    fill: #111614;
  }
`;

const Spare = styled.ul`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px 16px;
  margin: 0;
  padding: 16px;
  border-radius: var(--m-radius-group);
  background: var(--m-surface);
  list-style: none;
  font-size: 16px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  text-align: center;
`;

const Accent = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--m-accent);
`;

function Qr({ text }: { text: string }) {
  const { size, path } = useMemo(() => {
    const grid = qrCode(text);
    return { size: grid.length, path: grid.flatMap((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : ""))).join("") };
  }, [text]);
  return (
    <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label="QR-код для застосунку з кодами" shapeRendering="crispEdges">
      <path d={path} />
    </svg>
  );
}

// Сервер пояснює причину сам: код не підійшов, забагато спроб, немає ключа.
const reason = (err: unknown, fallback: string): string => (isAxiosError(err) && err.response?.data?.error) || fallback;

const copy = async (text: string, done: string) => {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(done);
  } catch {
    toast.error("Не вдалося скопіювати. Перепишіть з екрана.");
  }
};

interface Props {
  enabled: boolean;
  onClose: () => void;
}

export default function TwoFactorSheet({ enabled, onClose }: Props) {
  const isMobile = useIsMobile();
  const client = useQueryClient();
  const [code, setCode] = useState("");
  const [spare, setSpare] = useState<string[] | null>(null);
  // Ключ щоразу новий: у кеші йому робити нічого, а оновлення даних не має підмінити його посеред налаштування.
  const setup = useQuery({ queryKey: ["two-factor-setup"], queryFn: beginTwoFactorApi, enabled: !enabled, gcTime: 0, staleTime: "static", retry: false, refetchOnWindowFocus: false });
  const refresh = () => client.invalidateQueries({ queryKey: ["two-factor"] });
  const failed = (text: string) => (err: unknown) => {
    setCode("");
    toast.error(reason(err, text));
  };
  const enable = useMutation({
    mutationFn: () => enableTwoFactorApi(code.trim()),
    onSuccess: async (codes) => {
      setSpare(codes);
      await refresh();
    },
    onError: failed("Код не підійшов. Введіть той, що на екрані зараз."),
  });
  const disable = useMutation({
    mutationFn: () => disableTwoFactorApi(code.trim()),
    onSuccess: async () => {
      await refresh();
      toast.success("Вхід із кодом вимкнено");
      onClose();
    },
    onError: failed("Код не підійшов. Введіть той, що на екрані зараз."),
  });

  if (spare) {
    return (
      <Sheet
        open
        onOpenChange={(open) => !open && onClose()}
        title="Резервні коди"
        footer={
          <PrimaryButton type="button" onClick={onClose}>
            Коди збережено
          </PrimaryButton>
        }
      >
        <Section>
          <Hasyk pose="zakhyst" width={130} />
          <Footnote style={{ margin: "0 0 12px" }}>Якщо телефон загубиться, увійдете одним із цих кодів замість шести цифр. Кожен спрацює один раз. Більше ми їх не покажемо.</Footnote>
          <Spare>
            {spare.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </Spare>
        </Section>
        <Group>
          <Row
            onClick={() => copy(spare.join("\n"), "Коди скопійовано")}
            title={
              <Accent>
                <HiOutlineDocumentDuplicate size={20} aria-hidden="true" />
                Скопіювати всі
              </Accent>
            }
          />
        </Group>
      </Sheet>
    );
  }

  const field = (
    <Row
      title="Код"
      trailing={
        <RowInput
          aria-label={enabled ? "Код із застосунку або резервний код" : "Шість цифр із застосунку"}
          name="otp"
          inputMode={enabled ? "text" : "numeric"}
          autoComplete="one-time-code"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="6 цифр"
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
      }
    />
  );

  if (enabled) {
    return (
      <Sheet
        open
        onOpenChange={(open) => !open && onClose()}
        title="Вимкнути вхід із кодом"
        footer={
          <PrimaryButton type="button" disabled={code.trim().length < 6 || disable.isPending} onClick={() => disable.mutate()}>
            Вимкнути
          </PrimaryButton>
        }
      >
        <Section>
          <Group>{field}</Group>
          <Footnote>Введіть код із застосунку або резервний код. Далі для входу вистачить самого пароля.</Footnote>
        </Section>
      </Sheet>
    );
  }

  const { data } = setup;
  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title="Вхід із кодом"
      footer={
        data && (
          <PrimaryButton type="button" disabled={code.trim().length !== 6 || enable.isPending} onClick={() => enable.mutate()}>
            Увімкнути
          </PrimaryButton>
        )
      }
    >
      {setup.isError && <Footnote style={{ margin: 0 }}>{reason(setup.error, "Не вдалося почати. Спробуйте ще раз.")}</Footnote>}
      {setup.isLoading && <ActivityIndicator />}
      {data && (
        <>
          <Section caption={isMobile ? "1. Додайте WEGAS у застосунок із кодами" : "1. Скануйте застосунком із кодами"}>
            {!isMobile && (
              <Code>
                <Qr text={data.url} />
              </Code>
            )}
            <Group>
              {isMobile && (
                <Row
                  onClick={() => window.location.assign(data.url)}
                  title={
                    <Accent>
                      <HiOutlineArrowTopRightOnSquare size={20} aria-hidden="true" />
                      Відкрити застосунок
                    </Accent>
                  }
                />
              )}
              <Row
                onClick={() => copy(data.secret, "Ключ скопійовано")}
                title="Ключ вручну"
                subtitle={data.secret.replace(/(.{4})(?=.)/g, "$1 ")}
                wrapSubtitle
                trailing={<HiOutlineDocumentDuplicate size={20} color="var(--m-accent)" aria-label="Скопіювати" />}
              />
            </Group>
            <Footnote>Підійде «Паролі» на iPhone, Google Authenticator чи будь-який схожий застосунок.</Footnote>
          </Section>
          <Section caption="2. Введіть код, який він показує">
            <Group>{field}</Group>
          </Section>
        </>
      )}
    </Sheet>
  );
}
