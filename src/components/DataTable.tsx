import type { ReactNode } from 'react';

export interface Column<T> {
  head: string;
  cell: (row: T) => ReactNode;
  /** Right-aligned figures. */
  num?: boolean;
  nowrap?: boolean;
  /** Names the row. One column in each table. */
  title?: boolean;
  /**
   * On a phone each row becomes a list item. `end` sits beside the title, `label` keeps its
   * heading, `plain` drops it, and `hide` leaves the column for larger screens.
   */
  phone?: 'end' | 'label' | 'plain' | 'hide';
}

/** Rows and columns on a computer, a list on a phone. Roles are stated because the list layout changes display. */
export function DataTable<T>({
  label,
  columns,
  rows,
  rowKey,
  empty,
  expanded,
}: {
  label: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  empty?: string;
  /** Replaces a row with other content, such as a form to edit it. */
  expanded?: (row: T) => ReactNode | null;
}) {
  return (
    <div className="table-wrap" tabIndex={0} role="region" aria-label={label}>
      <table className="data listing" role="table">
        <thead role="rowgroup">
          <tr role="row">
            {columns.map((c) => (
              <th key={c.head} role="columnheader" scope="col" className={c.num ? 'num' : undefined}>
                {c.head}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {rows.map((row) => {
            const open = expanded?.(row);
            if (open)
              return (
                <tr key={rowKey(row)} role="row" className="expanded">
                  <td role="cell" colSpan={columns.length}>
                    {open}
                  </td>
                </tr>
              );
            return (
              <tr key={rowKey(row)} role="row">
                {columns.map((c) => {
                  const className = [c.num ? 'num' : '', c.nowrap ? 'nowrap' : '', c.title ? 'is-title' : `on-phone-${c.phone ?? 'plain'}`].filter(Boolean).join(' ');
                  return c.title ? (
                    <th key={c.head} role="rowheader" scope="row" className={className}>
                      {c.cell(row)}
                    </th>
                  ) : (
                    <td key={c.head} role="cell" className={className} data-label={c.head}>
                      {c.cell(row)}
                    </td>
                  );
                })}
              </tr>
            );
          })}
          {rows.length === 0 && empty && (
            <tr role="row">
              <td role="cell" colSpan={columns.length} className="muted">
                {empty}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
