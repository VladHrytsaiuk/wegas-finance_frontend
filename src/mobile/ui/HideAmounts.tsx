import { HiOutlineEye, HiOutlineEyeSlash } from "react-icons/hi2";
import styled from "styled-components";

import { setAmountsHidden, useAmountsHidden } from "../../utils/privacy";

const Eye = styled.button`
  display: inline-grid;
  place-items: center;
  flex-shrink: 0;
  width: 44px;
  height: 44px;
  margin: -10px 0;
  padding: 0;
  border: none;
  border-radius: 12px;
  background: none;
  color: var(--m-label-2);
  cursor: pointer;

  @media (hover: hover) {
    &:hover {
      color: var(--m-label);
    }
  }
`;

/** Око біля залишку: ховає суми в усьому застосунку, як у банку. */
export function HideAmounts() {
  const hidden = useAmountsHidden();
  return (
    <Eye type="button" aria-label="Сховати суми" aria-pressed={hidden} onClick={() => setAmountsHidden(!hidden)}>
      {hidden ? <HiOutlineEyeSlash size={22} aria-hidden="true" /> : <HiOutlineEye size={22} aria-hidden="true" />}
    </Eye>
  );
}
