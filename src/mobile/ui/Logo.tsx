import styled from "styled-components";

// Логотип WEGAS Finance. Для кожного тла в наборі бренду є свій файл, тож зайвий
// просто сховано стилями: тема змінюється без миготіння й без стану в React.

const FOLDER = "/OurBranding/logo";
/** Ширина до висоти: місце під малюнок зайняте ще до завантаження. */
const RATIO = { mark: 616 / 472, row: 3731 / 476 } as const;

const Box = styled.span<{ $height: number }>`
  display: inline-flex;
  flex-shrink: 0;
  height: ${(p) => p.$height}px;

  img {
    display: block;
    width: auto;
    height: 100%;
  }

  img[data-on="dark"],
  [data-theme="dark"] & img[data-on="light"] {
    display: none;
  }

  [data-theme="dark"] & img[data-on="dark"] {
    display: block;
  }
`;

interface LogoProps {
  view?: "mark" | "row";
  height: number;
  /** Фірмове зелене тло: там логотип білий у будь-якій темі. */
  onGreen?: boolean;
  /** Порожній, коли поруч уже є назва або підпис посилання. */
  alt?: string;
}

export function Logo({ view = "row", height, onGreen, alt = "WEGAS Finance" }: LogoProps) {
  const size = { height, width: Math.round(height * RATIO[view]) };
  return (
    <Box $height={height}>
      {onGreen ? (
        <img src={`${FOLDER}/${view}-on-green.svg`} alt={alt} {...size} />
      ) : (
        <>
          <img data-on="light" src={`${FOLDER}/${view}-on-light.svg`} alt={alt} {...size} />
          <img data-on="dark" src={`${FOLDER}/${view}-on-dark.svg`} alt={alt} {...size} />
        </>
      )}
    </Box>
  );
}
