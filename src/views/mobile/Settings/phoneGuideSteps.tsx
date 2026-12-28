import type { ReactNode } from "react";
import { HiBellAlert, HiOutlineBellAlert, HiOutlineCreditCard, HiOutlineMap, HiOutlineWallet, HiPlus } from "react-icons/hi2";

import { phoneUrl } from "../../../services/apiPhone";
import {
  AddRow,
  AllowDialog,
  BottomPanel,
  Chips,
  DownloadIcon,
  HomeBar,
  Item,
  Items,
  KeyboardBar,
  Pair,
  SearchBar,
  Shot,
  ShotBlue,
  ShotCard,
  ShotIcon,
  ShotLine,
  ShotSentence,
  ShotSwitch,
  ShotToken,
  Tap,
  TitleBar,
  Unfold,
} from "./ShortcutShot";
import type { Labels } from "./shortcutLabels";

// Кроки обох «Команд» для iOS 27: що зробити, малюнок і що скопіювати.

export type GuideKind = "wallet" | "bank";
export type CopyKind = "url" | "header" | "key" | "fields";

export interface GuideStep {
  title: string;
  text: ReactNode;
  shot?: ReactNode;
  copy?: CopyKind[];
  tip?: ReactNode;
}

export const GUIDES: Record<GuideKind, { title: string; fields: string[]; about: string }> = {
  wallet: { title: "Оплати через Apple Pay", fields: ["merchant", "amount", "card"], about: "Телефоном або годинником у магазині" },
  bank: { title: "Сповіщення банку", fields: ["app", "title", "text"], about: "Карткою, в інтернеті, перекази" },
};

const b = (name: string) => <b translate="no">«{name}»</b>;

const walletIcon = (
  <ShotIcon $color="transparent">
    <HiOutlineWallet size={24} color="#0a84ff" />
  </ShotIcon>
);
const bellIcon = (
  <ShotIcon $color="transparent">
    <HiBellAlert size={24} color="#ff453a" />
  </ShotIcon>
);
const small = { verticalAlign: -2, marginRight: 4 };

export function guideSteps(kind: GuideKind, l: Labels): GuideStep[] {
  const wallet = kind === "wallet";
  const trigger = wallet ? l.wallet : l.notification;
  const values: [string, string][] = wallet
    ? [["merchant", l.merchant], ["amount", l.amount], ["card", l.card]]
    : [["title", l.title], ["text", l.content]];
  const value = (name: string) => (
    <ShotToken style={{ fontSize: 14, whiteSpace: "nowrap" }}>
      {wallet ? <HiOutlineCreditCard size={14} style={small} /> : <HiOutlineBellAlert size={14} style={small} />}
      {name}
    </ShotToken>
  );

  return [
    {
      title: "Створіть нову команду",
      text: <>Відкрийте на iPhone програму {b(l.app)}. Вона вже є на кожному телефоні. Натисніть плюс угорі праворуч.</>,
      tip: "Не знаходите? Потягніть домашній екран униз і напишіть назву в пошуку.",
      shot: (
        <Shot label={`Головний екран «${l.app}», стрілка на плюс`}>
          <HomeBar name={l.app} />
        </Shot>
      ),
    },
    {
      title: "Відкрийте пошук",
      text: <>Зʼявиться порожня команда. Унизу натисніть на поле {b(l.search)}.</>,
      shot: (
        <Shot label={`Порожня команда, стрілка на поле «${l.search}» внизу`}>
          <TitleBar name={l.newShortcut} />
          <div style={{ height: 48 }} />
          <BottomPanel search={l.search} mark="search" />
        </Shot>
      ),
    },
    {
      title: "Виберіть автоматизацію",
      text: <>Під пошуком є ряд кнопок. Натисніть {b(l.automation)}: так команда запускатиметься сама.</>,
      shot: (
        <Shot label={`Панель пошуку, стрілка на кнопку «${l.automation}»`}>
          <SearchBar>
            <span style={{ color: "#98989f" }}>{l.search}</span>
          </SearchBar>
          <Chips first={l.automation} second={l.scripting} />
        </Shot>
      ),
    },
    {
      title: wallet ? "Знайдіть Гаманець" : "Знайдіть сповіщення",
      text: <>Прокрутіть список до розділу {b(l.apps)} і натисніть {b(trigger)}.</>,
      shot: (
        <Shot label={`Список автоматизацій, обведено «${trigger}»`}>
          <SearchBar chip={l.automation} />
          <div style={{ margin: "6px 6px 12px", fontSize: 19, fontWeight: 600 }}>{l.apps}</div>
          <Items>
            <Item icon={walletIcon} title={l.wallet} hint={l.walletHint} mark={wallet} />
            <Item icon={bellIcon} title={l.notification} hint={l.notificationHint} mark={!wallet} />
          </Items>
        </Shot>
      ),
    },
    wallet
      ? {
          title: "Виберіть картки",
          text: (
            <>
              Натисніть сині слова {b(l.anyCard)} (1) і позначте свої картки. Потім натисніть стрілочку (2). {b(l.automation)} має бути ввімкнено, {b(l.notify)} вимкнено.
            </>
          ),
          tip: "Картку monobank не позначайте, якщо банк уже підключено до WEGAS: ті оплати приходять самі.",
          shot: (
            <Shot label={`Блок картки: 1 «${l.anyCard}», 2 стрілочка`}>
              <ShotCard style={{ marginTop: 8 }}>
                <ShotSentence>
                  {walletIcon}
                  {l.whenCard}{" "}
                  <Tap n={1}>
                    <ShotToken style={{ display: "block" }}>{l.anyCard}</ShotToken>
                  </Tap>{" "}
                  {l.whenCardEnd}{" "}
                  <span style={{ marginLeft: 8 }}>
                    <Tap n={2} round>
                      <Unfold />
                    </Tap>
                  </span>
                </ShotSentence>
                <ShotLine>
                  {l.categories} <ShotBlue>{l.anyCategory}</ShotBlue>
                </ShotLine>
                <ShotLine>
                  {l.merchants} <ShotBlue>{l.anyMerchant}</ShotBlue>
                </ShotLine>
                <ShotLine>
                  {l.automation} <ShotSwitch on />
                </ShotLine>
                <ShotLine>
                  {l.notify} <ShotSwitch on={false} />
                </ShotLine>
              </ShotCard>
            </Shot>
          ),
        }
      : {
          title: "Виберіть банк",
          text: (
            <>
              Натисніть синє слово {b(l.appSlot)} (1) і виберіть застосунок банку. Потім натисніть стрілочку (2). {b(l.automation)} має бути ввімкнено, {b(l.notify)} вимкнено.
            </>
          ),
          tip: "Для кожного банку потрібна окрема команда. monobank не вибирайте, якщо його вже підключено до WEGAS.",
          shot: (
            <Shot label={`Блок сповіщення: 1 «${l.appSlot}», 2 стрілочка`}>
              <ShotCard style={{ marginTop: 8 }}>
                <ShotSentence>
                  {bellIcon}
                  {l.whenNotification}{" "}
                  <Tap n={1}>
                    <ShotToken $empty style={{ display: "block" }}>
                      {l.appSlot}
                    </ShotToken>
                  </Tap>{" "}
                  <span style={{ marginLeft: 12 }}>
                    <Tap n={2} round>
                      <Unfold />
                    </Tap>
                  </span>
                </ShotSentence>
                <ShotLine>
                  <ShotBlue>
                    <HiPlus size={16} style={small} />
                    {l.addFilter}
                  </ShotBlue>
                </ShotLine>
                <ShotLine>
                  {l.automation} <ShotSwitch on />
                </ShotLine>
                <ShotLine>
                  {l.notify} <ShotSwitch on={false} />
                </ShotLine>
              </ShotCard>
            </Shot>
          ),
        },
    {
      title: "Додайте дію",
      text: <>Знову натисніть {b(l.search)} внизу й напишіть <b translate="no">URL</b>. У списку виберіть {b(l.getContents)}.</>,
      tip: <>Поруч є схожа {b(l.getHeaders)}. Вона не підійде.</>,
      shot: (
        <Shot label={`Результати пошуку, обведено «${l.getContents}»`}>
          <SearchBar>URL</SearchBar>
          <Items>
            <Item
              icon={
                <ShotIcon $color="#0a84ff">
                  <HiOutlineMap size={17} />
                </ShotIcon>
              }
              title={l.getMaps}
            />
            <Item icon={<DownloadIcon />} title={l.getHeaders} />
            <Item icon={<DownloadIcon />} title={l.getContents} mark />
          </Items>
        </Shot>
      ),
    },
    {
      title: "Вставте адресу",
      text: <>Скопіюйте адресу кнопкою нижче. У новому блоці натисніть синє слово {b(l.url)} і вставте її.</>,
      copy: ["url"],
      shot: (
        <Shot label={`Блок «${l.contentsOf}», стрілка на «${l.url}»`}>
          <ShotCard>
            <ShotSentence style={{ paddingBottom: 66 }}>
              <DownloadIcon />
              {l.contentsOf}{" "}
              <Tap side="up">
                <ShotToken $empty style={{ display: "block" }}>
                  {l.url}
                </ShotToken>
              </Tap>
            </ShotSentence>
          </ShotCard>
        </Shot>
      ),
    },
    {
      title: "Змініть GET на POST",
      text: <>Натисніть стрілочку після адреси (1), блок розгорнеться. Біля слова {b(l.method)} натисніть <b translate="no">GET</b> (2) і виберіть <b translate="no">POST</b>.</>,
      shot: (
        <Shot label={`Розгорнутий блок: 1 стрілочка, 2 «${l.method}» POST`}>
          <ShotCard>
            <ShotSentence>
              <DownloadIcon />
              {l.contentsOf} <ShotToken>https://…/phone/record</ShotToken>{" "}
              <span style={{ marginLeft: 12 }}>
                <Tap n={1} round>
                  <Unfold />
                </Tap>
              </span>
            </ShotSentence>
            <ShotLine>
              {l.method}
              <Tap n={2} side="right">
                <ShotBlue style={{ display: "block", padding: "4px 12px" }}>POST</ShotBlue>
              </Tap>
            </ShotLine>
          </ShotCard>
        </Shot>
      ),
    },
    {
      title: "Вставте ключ",
      text: (
        <>
          Натисніть {b(l.headers)}, далі {b(l.addHeader)}. Зʼявиться рядок із двох полів. У ліве (1) вставте слово <b translate="no">Authorization</b>, у праве (2) ключ.
        </>
      ),
      copy: ["header", "key"],
      tip: <>Ключ починається зі слова <b translate="no">Bearer</b> і пробілу. Не стирайте їх.</>,
      shot: (
        <Shot label={`«${l.headers}»: 1 Authorization, 2 ключ із Bearer`}>
          <ShotCard>
            <ShotLine style={{ border: 0 }}>{l.headers}</ShotLine>
            <div style={{ paddingTop: 10 }}>
              <Pair
                name={
                  <Tap n={1}>
                    <span style={{ display: "block", padding: "4px 5px", fontSize: 13.5 }}>Authorization</span>
                  </Tap>
                }
              >
                <Tap n={2}>
                  <span style={{ display: "block", padding: "4px 6px", fontSize: 13.5, whiteSpace: "nowrap" }}>Bearer wegas_…</span>
                </Tap>
              </Pair>
            </div>
            <ShotLine>
              <AddRow>{l.addHeader}</AddRow>
            </ShotLine>
          </ShotCard>
        </Shot>
      ),
    },
    {
      title: "Додайте три поля",
      text: (
        <>
          Нижче є {b(l.body)}, там має стояти <b translate="no">JSON</b>. Натисніть {b(l.addField)}, виберіть {b(l.text)} і вставте назву в ліве поле. Так тричі.
        </>
      ),
      copy: ["fields"],
      tip: "Назви англійською, малими літерами й без пробілів, навіть якщо iPhone український.",
      shot: (
        <Shot label={`«${l.body}»: поля ${GUIDES[kind].fields.join(", ")} і стрілка на «${l.addField}»`}>
          <ShotCard>
            <ShotLine style={{ border: 0 }}>
              {l.body} <ShotBlue>JSON</ShotBlue>
            </ShotLine>
            {GUIDES[kind].fields.map((name) => (
              <Pair key={name} name={name}>
                <span style={{ color: "#98989f" }}>{l.text}</span>
              </Pair>
            ))}
            <ShotLine>
              <Tap side="left" round>
                <AddRow>{l.addField}</AddRow>
              </Tap>
            </ShotLine>
          </ShotCard>
        </Shot>
      ),
    },
    {
      title: "Підставте змінну",
      text: (
        <>
          Натисніть порожнє місце праворуч від <b translate="no">{values[0][0]}</b> (1). Над клавіатурою зʼявиться {b(l.input)}, натисніть (2). Так само в {wallet ? "решті двох рядків" : <>рядку <b translate="no">text</b></>}.
        </>
      ),
      tip: wallet ? <>Wallet дає лише назву картки, без номера. Якщо в команді вибрано одну картку, допишіть у рядку <b translate="no">card</b> після змінної пробіл і 4 останні цифри: рахунок визначиться сам.</> : <>У рядку <b translate="no">app</b> змінна не потрібна: просто напишіть назву банку, наприклад Privat24.</>,
      shot: (
        <Shot label={`1 поле праворуч від ${values[0][0]}, 2 «${l.input}» над клавіатурою`}>
          <ShotCard style={{ marginTop: 10 }}>
            <Pair name={values[0][0]}>
              <Tap n={1}>
                <span style={{ display: "block", padding: "4px 24px 4px 14px", color: "#98989f" }}>{l.text}</span>
              </Tap>
            </Pair>
          </ShotCard>
          <KeyboardBar>
            <Tap n={2} side="down">
              <span style={{ display: "block", padding: "6px 14px", color: "#409cff" }}>{l.input}</span>
            </Tap>
          </KeyboardBar>
        </Shot>
      ),
    },
    {
      title: "Скажіть, що саме брати",
      text: (
        <>
          Натисніть вставлену синю {b(l.input)}. Відкриється список. Виберіть у кожному рядку своє: {values.map(([key, name], i) => (
            <span key={key}>
              {i > 0 && ", "}<b translate="no">{key}</b> → {b(name)}
            </span>
          ))}. Має вийти, як на малюнку.
        </>
      ),
      tip: <>Ліворуч мають бути саме <b translate="no">{GUIDES[kind].fields.join(", ")}</b>. З іншою назвою WEGAS нічого не прочитає.</>,
      shot: (
        <Shot label={`Готове тіло запиту: ${values.map((v) => v.join(" — ")).join(", ")}`}>
          <ShotCard>
            <ShotLine style={{ border: 0 }}>
              {l.body} <ShotBlue>JSON</ShotBlue>
            </ShotLine>
            {!wallet && <Pair name="app">Privat24</Pair>}
            {values.map(([key, name]) => (
              <Pair key={key} name={key}>
                <Tap>{value(name)}</Tap>
              </Pair>
            ))}
          </ShotCard>
        </Shot>
      ),
    },
    {
      title: "Перевірте",
      text: (
        <>
          Натисніть ▶ унизу праворуч (1). Телефон запитає дозвіл, виберіть {b(l.alwaysAllow)} (2). Під блоком має зʼявитися «Звʼязок із WEGAS є».
        </>
      ),
      tip: "Якщо помилка, перевірте адресу, POST і ключ зі словом Bearer.",
      shot: (
        <Shot label={`Кнопка запуску внизу праворуч і дозвіл «${l.alwaysAllow}»`}>
          <AllowDialog text={l.allowAsk.replace("{name}", l.getContents).replace("{host}", new URL(phoneUrl()).hostname)} always={l.alwaysAllow} once={l.allow} />
          <BottomPanel search={l.search} mark="play" />
        </Shot>
      ),
    },
    {
      title: "Назвіть і заплатіть",
      text: (
        <>
          Натисніть назву вгорі, далі {b(l.rename)}. Наприклад, <b translate="no">{wallet ? "WEGAS Apple Pay" : "WEGAS Privat24"}</b>. Після першої оплати WEGAS запитає, на який рахунок її записати. Далі все само.
        </>
      ),
      tip: wallet
        ? "Щоб записувалися й оплати в інтернеті, зробіть другу команду, для сповіщень банку. Рахунок виберіть той самий: тоді оплата не подвоїться."
        : "Якщо сповіщення банку сховано на заблокованому екрані або банк закрито через Face ID, команда не побачить тексту.",
      shot: (
        <Shot label="Верх екрана, обведено назву команди">
          <TitleBar name={wallet ? "WEGAS Apple Pay" : "WEGAS Privat24"} mark />
        </Shot>
      ),
    },
  ];
}
