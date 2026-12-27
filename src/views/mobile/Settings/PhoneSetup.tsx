import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import styled from "styled-components";

import { Footnote } from "../../../mobile/ui/Field";
import { Hasyk } from "../../../mobile/ui/Hasyk";
import { ActionButton } from "../../../mobile/ui/Page";
import { Segmented } from "../../../mobile/ui/Segmented";
import { createPhoneKeyApi, phoneUrl } from "../../../services/apiPhone";
import { deviceName, isAndroid } from "../../../utils/device";
import { KeyBox } from "./KeyBox";
import { Steps } from "./Steps";
import { errorText } from "./family";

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
  <>Додайте дію «Отримати вміст URL-адреси» і вставте адресу WEGAS.</>,
  <>
    Розгорніть дію: метод <b translate="no">POST</b>. У заголовках додайте <b translate="no">Authorization</b> і вставте ключ. Тіло запиту: <b translate="no">JSON</b>.
  </>,
  <>Додайте в тіло текстові поля: {fields(rows)}. Значення беріть зі змінної «Вхідні дані команди».</>,
];

export function PhoneSetup({ secret, onSecret }: { secret: string; onSecret: (secret: string) => void }) {
  const queryClient = useQueryClient();
  const [phone, setPhone] = useState<Phone>(() => (isAndroid() ? "android" : "ios27"));
  const create = useMutation({
    mutationFn: () => createPhoneKeyApi(phone === "android" ? "MacroDroid" : `Команди, ${deviceName()}`),
    onSuccess: (made) => {
      onSecret(made.secret);
      return queryClient.invalidateQueries({ queryKey: ["phone"] });
    },
    onError: (error) => toast.error(errorText(error, "Не вдалося створити ключ")),
  });

  const wallet = request([["merchant", "продавець"], ["amount", "сума"], ["card", "картка"]]);
  const bank = request([["app", "назва банку, впишіть самі"], ["title", "заголовок сповіщення"], ["text", "його текст"]]);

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
        <div>
          <ActionButton $primary disabled={create.isPending} onClick={() => create.mutate()} style={{ width: "100%" }}>
            {create.isPending ? "Створюємо…" : "Створити ключ для телефону"}
          </ActionButton>
          <Footnote>Ключ і адресу вставите в кроках нижче.</Footnote>
        </div>
      )}

      {phone === "android" ? (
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
              <>У застосунку «Команди» відкрийте «Автоматизація» і створіть нову.</>,
              <>Тригер: транзакція у Wallet. Позначте картки, крім тих, що оновлює банк, і виберіть запуск одразу, без запиту.</>,
              ...wallet,
            ]}
            note="Спрацьовує лише для оплат телефоном або годинником. Оплати в інтернеті за номером картки сюди не потрапляють."
          />
          {phone === "ios27" ? (
            <Steps
              title="Інші оплати: сповіщення банку"
              steps={[<>Створіть ще одну автоматизацію. Тригер: сповіщення. Виберіть застосунок банку й запуск одразу.</>, ...bank]}
              note="Не спрацює, якщо банк закрито через Face ID засобами iPhone або його сповіщення сховано на заблокованому екрані. Для кожного банку потрібна своя автоматизація."
            />
          ) : (
            <Steps
              title="Інші оплати: SMS від банку"
              steps={[<>Створіть ще одну автоматизацію. Тригер: повідомлення. Виберіть відправника-банк і запуск одразу.</>, ...bank.slice(0, 2), <>Додайте в тіло текстові поля: {fields([["app", "назва банку, впишіть самі"], ["text", "текст повідомлення"]])}.</>]}
              note="До iOS 27 команди не читають сповіщень інших застосунків, лише SMS. Якщо банк не шле SMS, оплати картою в інтернеті беріть із виписки."
            />
          )}
        </>
      )}
      <Footnote style={{ margin: 0 }}>Назви кнопок у вашій версії можуть трохи відрізнятися.</Footnote>
    </Column>
  );
}
