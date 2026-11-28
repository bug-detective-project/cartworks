import type { ReactNode } from 'react';
import styles from './DataTable.module.css';
import { cx } from './cx.ts';
import ui from './ui.module.css';

export interface Column<Row> {
  header: string;
  cell: (row: Row) => ReactNode;
  align?: 'right';
  /** A column of buttons: it has no heading to repeat on a phone. */
  actions?: boolean;
}

interface Props<Row> {
  /** The name of the table, for whoever cannot see it. */
  label: string;
  columns: Column<Row>[];
  rows: Row[];
  rowKey: (row: Row) => string | number;
}

/**
 * A table of the store admin. Below 768px it turns into cards: each row is a card and each cell
 * says its own column, so nothing is cut and the page never scrolls sideways.
 */
export function DataTable<Row>({ label, columns, rows, rowKey }: Props<Row>) {
  return (
    <div className={cx(ui.card, styles.wrap)}>
      <table className={styles.table} aria-label={label}>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.header} scope="col" className={cx(column.align === 'right' && styles.right)}>
                {column.actions ? <span className={ui.sr}>{column.header}</span> : column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)}>
              {columns.map((column) => (
                <td key={column.header} data-label={column.actions ? undefined : column.header} className={cx(column.align === 'right' && styles.right, column.actions && styles.actions)}>
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
