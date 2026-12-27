import type { ReactNode } from "react";
import styled from "styled-components";
import {
  HiArrowDownTray,
  HiArrowUturnLeft,
  HiArrowUturnRight,
  HiChevronDown,
  HiChevronLeft,
  HiMagnifyingGlass,
  HiMinus,
  HiOutlineArrowUpOnSquare,
  HiOutlineClock,
  HiOutlineInformationCircle,
  HiOutlineMicrophone,
  HiOutlineSquare3Stack3D,
  HiPlay,
  HiPlus,
  HiXMark,
} from "react-icons/hi2";

// Екрани «Команд» намальовано кодом, а не знято: є обома мовами, чіткі на
// будь-якому телефоні, і на них не видно чужих ключів та карток.

const BLUE = "#0a84ff";
const MARK = "#ff9f0a";

const Frame = styled.div`
  overflow: hidden;
  width: 100%;
  max-width: 380px;
  margin: 0 auto;
  padding: 16px 12px;
  box-sizing: border-box;
  border-radius: 18px;
  background: #000;
  color: #fff;
  font-size: 16px;
  line-height: 1.35;
  letter-spacing: -0.01em;
  user-select: none;

  @media (max-width: 359px) {
    zoom: 0.8;
  }
`;

/** Малюнок екрана. Для читача екрана це одна картинка з підписом. */
export function Shot({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Frame role="img" aria-label={label} translate="no">
      {children}
    </Frame>
  );
}

// --- Позначки: обводка навколо того, що натиснути, стрілка й номер ---

type Side = "left" | "right" | "up" | "down";

const Target = styled.span<{ $block?: boolean; $round?: boolean }>`
  position: relative;
  z-index: 1;
  display: ${(p) => (p.$block ? "block" : p.$round ? "inline-grid" : "inline-block")};
  vertical-align: ${(p) => (p.$round ? "middle" : "baseline")};
  border-radius: ${(p) => (p.$round ? "999px" : "14px")};
  box-shadow: 0 0 0 3px ${MARK};
`;

/* Стрілка намальована вістрям праворуч; решту напрямків дає поворот. */
const PLACE: Record<Side, string> = {
  right: "right: calc(100% + 6px); top: 50%; transform: translateY(-50%);",
  left: "left: calc(100% + 6px); top: 50%; transform: translateY(-50%) scaleX(-1);",
  down: "bottom: calc(100% + 20px); left: 50%; transform: translateX(-50%) rotate(90deg);",
  up: "top: calc(100% + 20px); left: 50%; transform: translateX(-50%) rotate(-90deg);",
};

const Arrow = styled.svg<{ $side: Side }>`
  position: absolute;
  width: 58px;
  height: 30px;
  overflow: visible;
  filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.9));
  ${(p) => PLACE[p.$side]}
`;

const Badge = styled.span<{ $after: boolean }>`
  position: absolute;
  top: -12px;
  left: ${(p) => (p.$after ? "calc(100% - 6px)" : "-10px")};
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: ${MARK};
  color: #000;
  font-size: 14px;
  font-weight: 700;
  line-height: 1;
  letter-spacing: 0;
`;

/** Обвести й показати стрілкою; side: куди дивиться вістря. */
export function Tap({ side, n, block, round, children }: { side?: Side; n?: number; block?: boolean; round?: boolean; children: ReactNode }) {
  return (
    <Target $block={block} $round={round}>
      {children}
      {side && (
        <Arrow $side={side} viewBox="0 0 58 30" fill="none" stroke={MARK} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 24C16 10 32 8 52 15M40 4l13 11-15 10" />
        </Arrow>
      )}
      {n && <Badge $after={!!round && !block}>{n}</Badge>}
    </Target>
  );
}

// --- Частини екрана ---

const Card = styled.div`
  border-radius: 24px;
  background: #2c2c2e;

  & > :first-child {
    border-top: 0;
  }

  & + & {
    margin-top: 14px;
  }
`;

const Sentence = styled.div`
  padding: 14px 16px;
  font-size: 18px;
  line-height: 1.75;

  svg {
    vertical-align: -4px;
  }
`;

const Line = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 46px;
  padding: 4px 16px;
  box-sizing: border-box;
  border-top: 1px solid #3f3f42;

  & > :last-child:not(:first-child) {
    flex-shrink: 0;
  }
`;

const Token = styled.span<{ $empty?: boolean }>`
  padding: 3px 8px;
  border-radius: 8px;
  background: rgba(10, 132, 255, 0.16);
  color: ${(p) => (p.$empty ? "rgba(10, 132, 255, 0.85)" : "#409cff")};
  overflow-wrap: anywhere;
  box-decoration-break: clone;
  -webkit-box-decoration-break: clone;
`;

const Blue = styled.span`
  color: #409cff;
`;

const Dim = styled.span`
  color: #98989f;
`;

const Icon = styled.span<{ $color: string }>`
  flex-shrink: 0;
  display: inline-grid;
  place-items: center;
  width: 28px;
  height: 28px;
  margin-right: 8px;
  border-radius: 8px;
  background: ${(p) => p.$color};
  color: #fff;
  vertical-align: middle;

  && svg {
    vertical-align: 0;
  }
`;

const Round = styled.span<{ $color?: string }>`
  flex-shrink: 0;
  display: inline-grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: ${(p) => p.$color ?? "transparent"};
  box-shadow: ${(p) => (p.$color ? "none" : `inset 0 0 0 2px ${BLUE}`)};
  color: ${(p) => (p.$color ? "#fff" : BLUE)};
  vertical-align: middle;

  && svg {
    vertical-align: 0;
  }
`;

const Track = styled.span<{ $on: boolean }>`
  display: block;
  width: 56px;
  height: 28px;
  padding: 2px;
  box-sizing: border-box;
  border-radius: 14px;
  background: ${(p) => (p.$on ? "#30d158" : "#636366")};

  &::after {
    content: "";
    display: block;
    width: 34px;
    height: 24px;
    margin-left: ${(p) => (p.$on ? "18px" : "0")};
    border-radius: 12px;
    background: #fff;
  }
`;

export const ShotCard = Card;
export const ShotSentence = Sentence;
export const ShotLine = Line;
export const ShotToken = Token;
export const ShotBlue = Blue;
export const ShotDim = Dim;
export const ShotSwitch = ({ on }: { on: boolean }) => <Track $on={on} />;
export const ShotIcon = Icon;
export const Unfold = () => (
  <Round>
    <HiChevronDown size={14} />
  </Round>
);
export const DownloadIcon = () => (
  <Icon $color="#30d158">
    <HiArrowDownTray size={17} />
  </Icon>
);

/** Рядок «ключ і значення» в заголовках чи тілі запиту. */
const PairRow = styled(Line)`
  justify-content: flex-start;

  & > :nth-child(2) {
    flex: 0 0 34%;
    min-width: 0;
  }

  & > :last-child:not(:first-child) {
    flex-shrink: 1;
    min-width: 0;
  }
`;

export function Pair({ name, children }: { name: ReactNode; children: ReactNode }) {
  return (
    <PairRow>
      <Round $color="#ff453a">
        <HiMinus size={16} />
      </Round>
      <span>{name}</span>
      <span>{children}</span>
    </PairRow>
  );
}

const Plain = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 12px;
  padding: 4px 12px 4px 4px;
  margin-left: -4px;
`;

export const AddRow = ({ children }: { children: ReactNode }) => (
  <Plain>
    <Round $color="#30d158">
      <HiPlus size={16} />
    </Round>
    <Dim>{children}</Dim>
  </Plain>
);

// --- Панелі ---

const Top = styled.div<{ $wide?: boolean }>`
  display: grid;
  grid-template-columns: 44px 1fr ${(p) => (p.$wide ? "" : "44px")};
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;
  text-align: center;
  font-weight: 600;
`;

const Knob = styled.span`
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  background: #1f1f21;
`;

const Logo = () => (
  <Icon $color="#5e5ce6">
    <HiOutlineSquare3Stack3D size={18} />
  </Icon>
);

/** Верх екрана команди: назад, назва зі стрілочкою. */
export function TitleBar({ name, mark }: { name: string; mark?: boolean }) {
  const title = (
    <span style={{ display: "inline-block", padding: "4px 8px" }}>
      <Logo />
      {name} <HiChevronDown size={14} style={{ verticalAlign: -2 }} />
    </span>
  );
  return (
    <Top $wide={mark} style={mark ? { margin: "4px 0", whiteSpace: "nowrap" } : undefined}>
      <Knob>
        <HiChevronLeft size={22} />
      </Knob>
      <span>{mark ? <Tap round>{title}</Tap> : title}</span>
    </Top>
  );
}

const Home = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 4px;
  font-size: 28px;
  font-weight: 700;
`;

/** Головний екран «Команд» із плюсом. */
export const HomeBar = ({ name }: { name: string }) => (
  <Home>
    <span>{name}</span>
    <Tap side="right" round>
      <Knob>
        <HiPlus size={24} />
      </Knob>
    </Tap>
  </Home>
);

const Field = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 48px;
  padding: 0 16px;
  border-radius: 24px;
  background: #3a3a3c;

  svg:last-child:not(:first-child) {
    margin-left: auto;
  }
`;

const Panel = styled.div`
  padding: 18px;
  border-radius: 32px;
  background: #1f1f21;
`;

const Tools = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 10px 0;
`;

/** Нижня панель команди: пошук і кнопка запуску. */
export function BottomPanel({ search, mark }: { search: string; mark: "search" | "play" }) {
  const field = (
    <Field>
      <HiMagnifyingGlass size={20} />
      <Dim>{search}</Dim>
      <HiOutlineMicrophone size={20} />
    </Field>
  );
  const play = (
    <span style={{ display: "grid", padding: 6 }}>
      <HiPlay size={24} />
    </span>
  );
  return (
    <Panel>
      {mark === "search" ? (
        <Tap side="down" block round>
          {field}
        </Tap>
      ) : (
        field
      )}
      <Tools style={mark === "play" ? { paddingBottom: 62 } : undefined}>
        <HiArrowUturnLeft size={24} />
        <HiArrowUturnRight size={24} color="#636366" />
        <HiOutlineInformationCircle size={26} />
        <HiOutlineArrowUpOnSquare size={26} />
        {mark === "play" ? (
          <Tap n={1} side="up" round>
            {play}
          </Tap>
        ) : (
          play
        )}
      </Tools>
    </Panel>
  );
}

const SearchLine = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) 48px;
  gap: 10px;
  margin-bottom: 14px;

  ${Knob} {
    width: 48px;
    height: 48px;
    background: #3a3a3c;
  }
`;

const Chip = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 16px;
  border-radius: 22px;
  background: #2c2c2e;
  color: #409cff;
  white-space: nowrap;
`;

const Picked = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 8px;
  border-radius: 6px;
  background: #98989f;
`;

/** Рядок пошуку вгорі відкритої панелі. */
export const SearchBar = ({ children, chip }: { children?: ReactNode; chip?: string }) => (
  <SearchLine>
    <Field>
      <HiMagnifyingGlass size={20} style={{ flexShrink: 0 }} />
      {chip ? (
        <Picked>
          <HiOutlineClock size={18} />
          {chip}
        </Picked>
      ) : (
        children
      )}
    </Field>
    <Knob>
      <HiXMark size={24} />
    </Knob>
  </SearchLine>
);

export const Chips = ({ first, second }: { first: string; second: string }) => (
  <div data-scrolls="" style={{ display: "flex", gap: 12, paddingBottom: 62 }}>
    <Tap side="up" round>
      <Chip>
        <HiOutlineClock size={18} />
        {first}
      </Chip>
    </Tap>
    <Chip>{second}</Chip>
  </div>
);

const ItemBox = styled.div`
  display: flex;
  align-items: center;
  min-height: 56px;
  padding: 8px 14px;
  box-sizing: border-box;
  border-radius: 28px;
  background: #2c2c2e;

  small {
    display: block;
    font-size: 13px;
    color: #98989f;
  }
`;

const List = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

export const Items = List;

export function Item({ icon, title, hint, mark }: { icon: ReactNode; title: string; hint?: string; mark?: boolean }) {
  const row = (
    <ItemBox>
      {icon}
      <span>
        {title}
        {hint && <small>{hint}</small>}
      </span>
    </ItemBox>
  );
  return mark ? (
    <Tap block round>
      {row}
    </Tap>
  ) : (
    row
  );
}

const Keys = styled.div`
  margin: 74px -12px -16px;
  padding: 10px 12px 16px;
  background: #1f1f21;
  text-align: center;
`;

/** Смужка над клавіатурою, де лежить змінна. */
export const KeyboardBar = ({ children }: { children: ReactNode }) => <Keys>{children}</Keys>;

const Dialog = styled.div`
  margin: 0 auto 18px;
  max-width: 270px;
  padding: 18px 16px 16px;
  border-radius: 26px;
  background: #2c2c2e;
  font-size: 15px;

  p {
    margin: 0 0 14px;
  }

  div {
    padding: 9px;
    border-radius: 20px;
    background: #48484a;
    text-align: center;
  }
`;

export const AllowDialog = ({ text, always, once }: { text: string; always: string; once: string }) => (
  <Dialog>
    <p>{text}</p>
    <Tap n={2} block round>
      <div>{always}</div>
    </Tap>
    <div style={{ marginTop: 10 }}>{once}</div>
  </Dialog>
);
