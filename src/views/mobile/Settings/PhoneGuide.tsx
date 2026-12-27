import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import styled from "styled-components";

import { desk } from "../../../desktop/pane";
import { Footnote } from "../../../mobile/ui/Field";
import { ActionButton, Actions } from "../../../mobile/ui/Page";
import { Segmented } from "../../../mobile/ui/Segmented";
import { phoneUrl } from "../../../services/apiPhone";
import { KeyBox } from "./KeyBox";
import { PhoneKeyButton } from "./PhoneKeyButton";
import { GUIDES, guideSteps, type GuideKind } from "./phoneGuideSteps";
import { LABELS, type PhoneLanguage } from "./shortcutLabels";

// Інструкція «Команд»: один крок на екрані, малюнок зі стрілкою й те, що скопіювати.
// Крок живе в адресі: повернувшись із «Команд», бачиш те саме місце.

const LANGUAGE = "phone-guide-language";
const LANGUAGES: { value: PhoneLanguage; label: string }[] = [
  { value: "uk", label: "Українська" },
  { value: "en", label: "English" },
];

const Column = styled.div`
  display: flex;
  flex-direction: column;
  gap: 16px;
`;

const Progress = styled.div`
  height: 4px;
  overflow: hidden;
  border-radius: 2px;
  background: var(--m-fill);

  span {
    display: block;
    height: 100%;
    border-radius: 2px;
    background: var(--m-accent);
    transform-origin: left;
    transition: transform 0.25s ease;
  }

  @media (prefers-reduced-motion: reduce) {
    span {
      transition: none;
    }
  }
`;

const Card = styled.section`
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px;
  border-radius: var(--m-radius-group);
  background: var(--m-surface);
`;

const Title = styled.h2`
  margin: 0;
  font-size: 22px;
  line-height: 1.25;
  font-weight: 700;
  letter-spacing: -0.02em;
  text-wrap: balance;
  scroll-margin-top: 140px;

  &:focus {
    outline: none;
  }

  small {
    display: block;
    margin-bottom: 4px;
    font-size: 14px;
    font-weight: 500;
    letter-spacing: 0;
    color: var(--m-label-2);
  }
`;

const Text = styled.p`
  margin: 0;
  font-size: 17px;
  line-height: 1.5;
  text-wrap: pretty;

  ${desk} {
    font-size: 15px;
  }
`;

const Boxes = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

/* Кнопки під рукою, хоч який довгий крок. */
const Bottom = styled.div`
  position: sticky;
  bottom: 0;
  z-index: 2;
  margin: 0 calc(-1 * var(--m-gutter));
  padding: 10px var(--m-gutter);
  background: var(--m-bg);
`;

interface PhoneGuideProps {
  kind: GuideKind;
  secret: string;
  onSecret: (secret: string) => void;
  onDone: () => void;
}

export function PhoneGuide({ kind, secret, onSecret, onDone }: PhoneGuideProps) {
  const [params, setParams] = useSearchParams();
  const [language, setLanguage] = useState<PhoneLanguage>(() => {
    const saved = localStorage.getItem(LANGUAGE);
    return saved === "uk" || saved === "en" ? saved : navigator.language.startsWith("uk") ? "uk" : "en";
  });
  const title = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  const steps = guideSteps(kind, LABELS[language]);
  const index = Math.min(Math.max(Math.trunc(Number(params.get("step"))) || 1, 1), steps.length) - 1;
  const step = steps[index];
  const last = index === steps.length - 1;

  const go = (to: number) => {
    moved.current = true;
    setParams({ guide: kind, step: String(to + 1) }, { replace: true });
  };

  useEffect(() => {
    if (!moved.current) return;
    title.current?.focus({ preventScroll: true });
    title.current?.scrollIntoView({ block: "start" });
  }, [index]);

  return (
    <Column>
      <Footnote style={{ margin: "0 0 -8px" }}>Якою мовою ваш iPhone?</Footnote>
      <Segmented
        label="Мова iPhone"
        options={LANGUAGES}
        value={language}
        onChange={(value) => {
          localStorage.setItem(LANGUAGE, value);
          setLanguage(value);
        }}
      />
      <Progress aria-hidden="true">
        <span style={{ transform: `scaleX(${(index + 1) / steps.length})` }} />
      </Progress>
      <Card>
        <Title ref={title} tabIndex={-1}>
          <small>
            Крок {index + 1} з {steps.length}
          </small>
          {step.title}
        </Title>
        <Text>{step.text}</Text>
        {step.copy && (
          <Boxes>
            {step.copy.includes("url") && <KeyBox label="Адреса" value={phoneUrl()} copied="Адресу скопійовано" />}
            {step.copy.includes("header") && <KeyBox label="Ліве поле" value="Authorization" copied="Слово скопійовано" />}
            {step.copy.includes("key") &&
              (secret ? (
                <KeyBox label="Ключ, праве поле" value={`Bearer ${secret}`} copied="Ключ скопійовано" />
              ) : (
                <PhoneKeyButton onSecret={onSecret} />
              ))}
            {step.copy.includes("fields") &&
              GUIDES[kind].fields.map((name, i) => <KeyBox key={name} label={`Поле ${i + 1}`} value={name} copied={`Скопійовано: ${name}`} />)}
          </Boxes>
        )}
        {step.shot}
        {step.tip && <Footnote style={{ margin: 0 }}>{step.tip}</Footnote>}
      </Card>
      <Bottom>
        <Actions>
          {index > 0 && <ActionButton onClick={() => go(index - 1)}>Назад</ActionButton>}
          <ActionButton $primary onClick={() => (last ? onDone() : go(index + 1))}>
            {last ? "Готово" : "Далі"}
          </ActionButton>
        </Actions>
      </Bottom>
      <Footnote style={{ margin: 0 }}>Екрани перемальовано з iOS 27. У вашій версії вони можуть трохи відрізнятися.</Footnote>
    </Column>
  );
}
