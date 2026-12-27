import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import styled from "styled-components";

import { Footnote } from "../../../mobile/ui/Field";
import { Group, Row } from "../../../mobile/ui/Group";
import { Hasyk } from "../../../mobile/ui/Hasyk";
import { Segmented } from "../../../mobile/ui/Segmented";
import { phoneUrl } from "../../../services/apiPhone";
import { isAndroid } from "../../../utils/device";
import { KeyBox } from "./KeyBox";
import { PhoneKeyButton } from "./PhoneKeyButton";
import { Steps } from "./Steps";
import { GUIDES, type GuideKind } from "./phoneGuideSteps";

// Як навчити телефон записувати оплати: ключ, а далі кроки в «Командах» або MacroDroid.

const Column = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const Friend = styled(Hasyk)`
  align-self: center;
`;

type Phone = "ios27" | "ios17" | "android";

const PHONES: { value: Phone; label: string }[] = [
  { value: "ios27", label: "iOS 27" },
  { value: "ios17", label: "iOS 17–26" },
  { value: "android", label: "Android" },
];

const fields = (rows: [string, string][]) => (
  <>
    {rows.map(([key, value], i) => (
      <span key={key}>
        {i > 0 && ", "}
        <b translate="no">{key}</b> ({value})
      </span>
    ))}
  </>
);

/** Дія «Команди», однакова для оплат і сповіщень. */
const request = (rows: [string, string][]) => [
  <>Додайте дію «Отримати вміст URL-адреси» (Get Contents of URL) і вставте адресу WEGAS.</>,
  <>
    Розгорніть дію: метод <b translate="no">POST</b>. У заголовках (Headers) додайте <b translate="no">Authorization</b> і вставте ключ. Тіло запиту (Request Body): <b translate="no">JSON</b>.
  </>,
  <>Додайте в тіло текстові поля: {fields(rows)}. Значення беріть зі змінної «Вхідні дані команди» (Shortcut Input).</>,
];

export function PhoneSetup({ secret, onSecret }: { secret: string; onSecret: (secret: string) => void }) {
  const [, setParams] = useSearchParams();
  const [phone, setPhone] = useState<Phone>(() => (isAndroid() ? "android" : "ios27"));

  const wallet = request([["merchant", "продавець"], ["amount", "сума"], ["card", "картка"]]);
  const sms = request([["app", "назва банку, впишіть самі"], ["text", "текст повідомлення"]]);

  return (
    <Column>
      {!secret && <Friend pose="oplata-telefonom" width={150} />}
      <Segmented label="Який телефон" options={PHONES} value={phone} onChange={setPhone} />

      {secret ? (
        <div>
          <Column style={{ gap: 8 }}>
            <KeyBox label="Адреса" value={phoneUrl()} copied="Адресу скопійовано" />
            <KeyBox label="Ключ" value={`Bearer ${secret}`} copied="Ключ скопійовано" />
          </Column>
          <Footnote>Ключ видно лише зараз. Він дозволяє тільки додавати операції, а бачити ваші гроші з ним не можна.</Footnote>
        </div>
      ) : (
        <PhoneKeyButton android={phone === "android"} onSecret={onSecret} />
      )}

      {phone === "ios27" ? (
        <Group>
          {(Object.keys(GUIDES) as GuideKind[]).map((kind) => (
            <Row key={kind} onClick={() => setParams({ guide: kind })} title={GUIDES[kind].title} subtitle={GUIDES[kind].about} wrapSubtitle chevron />
          ))}
        </Group>
      ) : phone === "android" ? (
        <Steps
          title="MacroDroid: сповіщення банку й Google Wallet"
          steps={[
            <>Встановіть MacroDroid із Google Play і створіть новий макрос.</>,
            <>Тригер: отримано сповіщення. Виберіть Google Wallet і застосунки своїх банків. Телефон попросить доступ до сповіщень.</>,
            <>
              Дія: HTTP-запит, метод <b translate="no">POST</b>, адреса WEGAS. Додайте заголовок <b translate="no">Authorization</b> із ключем.
            </>,
            <>
              Тип вмісту: <b translate="no">text/plain</b>. У тіло через кнопку вставки змінних додайте три рядки: назва застосунку, заголовок сповіщення, його текст.
            </>,
            <>Збережіть макрос і вимкніть для MacroDroid економію батареї, інакше Android його зупинить.</>,
          ]}
          note="У безкоштовній версії є реклама й обмеження на кількість макросів. Тут досить одного."
        />
      ) : (
        <>
          <Steps
            title="Оплати через Apple Pay"
            steps={[
              <>У застосунку «Команди» (Shortcuts) відкрийте «Автоматизація» (Automation) і створіть нову.</>,
              <>Тригер: транзакція у Wallet. Позначте картки, крім тих, що оновлює банк, і виберіть «Запускати негайно» (Run Immediately).</>,
              ...wallet,
            ]}
            note="Спрацьовує лише для оплат телефоном або годинником. Оплати в інтернеті за номером картки сюди не потрапляють."
          />
          <Steps
            title="Інші оплати: SMS від банку"
            steps={[<>Створіть ще одну автоматизацію. Тригер: повідомлення (Message). Виберіть відправника-банк і запуск одразу.</>, ...sms]}
            note="До iOS 27 команди не читають сповіщень інших застосунків, лише SMS. Якщо банк не шле SMS, оплати картою в інтернеті беріть із виписки."
          />
        </>
      )}
      <Footnote style={{ margin: 0 }}>
        {phone === "ios27" ? "Покрокова інструкція з малюнками. Радимо зробити обидві: разом вони бачать усі оплати." : "Назви кнопок у вашій версії можуть трохи відрізнятися."}
      </Footnote>
    </Column>
  );
}
