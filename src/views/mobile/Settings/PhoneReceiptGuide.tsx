import styled from "styled-components";

import { Hasyk } from "../../../mobile/ui/Hasyk";
import { phoneReceiptUrl } from "../../../services/apiPhone";
import { KeyBox } from "./KeyBox";
import { PhoneKeyButton } from "./PhoneKeyButton";
import { Steps } from "./Steps";

// Чек із застосунку магазину: «Поділитися» → «Чек у WEGAS». Сайт у меню «Поділитися»
// iPhone не пускає, а команду — так.

const Column = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const Friend = styled(Hasyk)`
  align-self: center;
`;

export function PhoneReceiptGuide({ secret, onSecret }: { secret: string; onSecret: (secret: string) => void }) {
  return (
    <Column>
      {!secret && <Friend pose="oplata-telefonom" width={150} />}
      <KeyBox label="Адреса для чеків" value={phoneReceiptUrl()} copied="Адресу скопійовано" />
      {secret ? <KeyBox label="Ключ" value={`Bearer ${secret}`} copied="Ключ скопійовано" /> : <PhoneKeyButton onSecret={onSecret} />}
      <Steps
        title="Як зробити команду"
        steps={[
          <>У програмі «Команди» (Shortcuts) створіть нову команду й назвіть її «Чек у WEGAS».</>,
          <>Відкрийте її параметри, кнопка «і», й увімкніть «Показувати в аркуші поширення» (Show in Share Sheet).</>,
          <>Додайте дію «Отримати вміст URL-адреси» (Get Contents of URL) і вставте адресу для чеків.</>,
          <>
            Розгорніть дію. Метод: <b translate="no">POST</b>. У заголовках (Headers) додайте <b translate="no">Authorization</b> і вставте ключ.
          </>,
          <>Тіло запиту (Request Body): «Файл» (File). У ньому виберіть змінну «Вхідні дані команди» (Shortcut Input).</>,
          <>Додайте дію «Показати сповіщення» (Show Notification) і вставте в неї «Вміст URL-адреси» (Contents of URL). Там буде відповідь WEGAS.</>,
        ]}
        note="Ключ можна взяти й із команди для оплат: він той самий. Назви кнопок у вашій версії можуть трохи відрізнятися."
      />
      <Steps
        title="Як надіслати чек"
        steps={[<>В АТБ чи іншому магазині відкрийте чек і натисніть «Поділитися».</>, <>Виберіть «Чек у WEGAS».</>]}
        note="Читаємо PDF з АТБ і каси A-Check (напис унизу чека) та файли XML. Чек зʼявиться в «Чеках». Якщо вимкнути «Перевіряти чеки вручну», він сам додасться до оплати, яку записав телефон."
      />
    </Column>
  );
}
