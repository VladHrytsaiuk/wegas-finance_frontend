import { useState } from "react";
import { HiOutlineBookOpen } from "react-icons/hi2";
import styled from "styled-components";

import type { Book } from "../../../services/apiBooks";
import { getUploadedFileUrl } from "../../../utils/helpers";

const Box = styled.span<{ $width: number }>`
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  width: ${(p) => p.$width}px;
  height: ${(p) => Math.round(p.$width * 1.45)}px;
  border-radius: ${(p) => (p.$width > 60 ? 8 : 5)}px;
  overflow: hidden;
  color: var(--m-label-2);
  background: var(--m-fill);

  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
`;

/** Обкладинка; без фото чи з недоступним — нейтральна книжка. */
export function Cover({ book, width = 40 }: { book: Pick<Book, "photo">; width?: number }) {
  const [failed, setFailed] = useState("");
  const url = getUploadedFileUrl(book.photo);
  return (
    <Box $width={width} aria-hidden="true">
      {url && failed !== url ? <img src={url} alt="" loading="lazy" onError={() => setFailed(url)} /> : <HiOutlineBookOpen size={Math.round(width * 0.5)} />}
    </Box>
  );
}
