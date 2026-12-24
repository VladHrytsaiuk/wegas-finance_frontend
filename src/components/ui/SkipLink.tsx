import styled from "styled-components";
import { a11y } from "../../utils/a11y";

const Link = styled.a`
  position: fixed;
  top: calc(env(safe-area-inset-top) + 8px);
  left: 8px;
  z-index: 1000000;
  padding: 10px 14px;
  border-radius: 8px;
  background: var(--color-brand-600);
  color: #fff;
  font-weight: 600;
  transform: translateY(calc(-100% - 60px));

  &:focus {
    transform: none;
  }
`;

/** Перше посилання на сторінці: з клавіатури дозволяє оминути меню. */
export function SkipLink() {
  return (
    <Link
      href="#main"
      onClick={(e) => {
        e.preventDefault();
        document.getElementById("main")?.focus();
      }}
    >
      {a11y("skip")}
    </Link>
  );
}
