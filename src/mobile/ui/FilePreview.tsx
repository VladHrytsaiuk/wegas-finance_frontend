import styled from "styled-components";

const Preview = styled.div`
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  border: 1px solid var(--m-separator);
  border-radius: 12px;

  &:focus-visible {
    outline: 2px solid var(--m-accent);
  }

  table {
    border-collapse: collapse;
    font-size: 13px;
    white-space: nowrap;
  }

  th,
  td {
    max-width: 220px;
    padding: 8px 12px;
    overflow: hidden;
    text-align: left;
    text-overflow: ellipsis;
    border-bottom: 1px solid var(--m-separator);
  }

  tr:last-child > * {
    border-bottom: none;
  }

  th {
    font-weight: 600;
    background: var(--m-surface);
  }
`;

/** Початок таблиці з файлу: рядок із назвами колонок і кілька рядків під ним. */
export function FilePreview({ rows, header, from = 0 }: { rows: string[][]; header: number; from?: number }) {
  const shown = rows.slice(Math.max(0, from), header + 4);
  const columns = Array.from({ length: Math.max(0, ...shown.map((row) => row.length)) }, (_, i) => i);
  return (
    <Preview tabIndex={0} role="region" aria-label="Початок файлу">
      <table>
        <tbody>
          {shown.map((row, i) => (
            <tr key={i}>
              {columns.map((c) => (Math.max(0, from) + i === header ? <th key={c} scope="col">{row[c]}</th> : <td key={c}>{row[c]}</td>))}
            </tr>
          ))}
        </tbody>
      </table>
    </Preview>
  );
}
