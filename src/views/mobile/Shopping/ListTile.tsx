import styled from "styled-components";
import { HiOutlineShoppingCart } from "react-icons/hi2";

// Плитка списку: колір списку (пастельний, як стікер) і візок усередині.
// Білий колір із палітри лишається білим, тому має тонку рамку.

const Box = styled.span<{ $size: number; $color: string }>`
  width: ${(p) => p.$size}px;
  height: ${(p) => p.$size}px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  border-radius: ${(p) => Math.round(p.$size * 0.28)}px;
  /* У темній темі стікер не світить: приглушений фон, а сама барва на іконці. */
  background: ${(p) => (p.$color.startsWith("var") ? p.$color : `color-mix(in srgb, ${p.$color} var(--m-sticker-bg), var(--m-card))`)};
  color: ${(p) => (p.$color.startsWith("var") ? "var(--m-tint-gray-fg)" : `color-mix(in srgb, ${p.$color} var(--m-sticker-fg), #2c332f)`)};
  box-shadow: ${(p) => (/^(#fff(fff)?|white)$/i.test(p.$color) ? "inset 0 0 0 1px var(--m-separator)" : "none")};
`;

export function ListTile({
  color,
  size = 40,
}: {
  color?: string;
  size?: number;
}) {
  return (
    <Box $size={size} $color={color || "var(--m-tint-gray-bg)"} aria-hidden="true">
      <HiOutlineShoppingCart size={Math.round(size * 0.5)} />
    </Box>
  );
}
