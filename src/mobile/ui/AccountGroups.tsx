import { Fragment, type ReactNode } from "react";
import styled from "styled-components";

import { byAccountSection, type AccountLike } from "../accountSection";
import { Group } from "./Group";

const Kind = styled.h3`
  margin: 8px 0 0;
  font-size: 13px;
  line-height: 1.35;
  font-weight: 500;
  color: var(--m-label-2);
`;

/** Рахунки, поділені за видом, як на екрані «Рахунки». Один вид підпису не потребує. */
export function AccountGroups<T extends AccountLike>({ accounts, row }: { accounts: T[]; row: (account: T) => ReactNode }) {
  const kinds = byAccountSection(accounts);
  return kinds.map((kind) => (
    <Fragment key={kind.key}>
      {kinds.length > 1 && <Kind>{kind.caption}</Kind>}
      <Group>{kind.list.map(row)}</Group>
    </Fragment>
  ));
}
