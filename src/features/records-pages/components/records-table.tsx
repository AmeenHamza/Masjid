import type { Cell, RecordsPage, Tone } from '@/features/records-pages/types';

const TONES: Record<Tone, string> = {
  good: 'text-brand 300',
  warning: 'text-warn 300',
  bad: 'text-danger 300'
};

function CellText({ cell }: { cell: Cell | undefined }) {
  if (cell === undefined || typeof cell === 'string') return <>{cell || '-'}</>;
  return <span className={`font-bold ${TONES[cell.tone]}`}>{cell.text}</span>;
}

type Props = Pick<RecordsPage, 'columns' | 'rows' | 'total'> & { emptyLabel: string; caption: string };

/** A table on wide screens; on phones every row becomes a block with its own labels. */
export function RecordsTable({ columns, rows, total, emptyLabel, caption }: Props) {
  if (!rows.length) return <p className="rounded-panel border border-line p-8 text-center text-soft 400">{emptyLabel}</p>;

  const cellClass = (isAmount?: boolean) => `flex justify-between gap-4 px-4 py-1.5 md:table-cell md:py-3 ${isAmount ? 'md:text-end md:whitespace-nowrap' : ''}`;
  return (
    <table className="block w-full overflow-hidden rounded-panel border border-line bg-surface text-sm 950/70 md:table">
      <caption className="sr-only">{caption}</caption>
      <thead className="hidden bg-sunken md:table-header-group">
        <tr>{columns.map((column) => <th key={column.key} scope="col" className={`px-4 py-3 font-bold ${column.isAmount ? 'text-end' : 'text-start'}`}>{column.label}</th>)}</tr>
      </thead>
      <tbody className="block md:table-row-group">
        {rows.map((row, index) => (
          <tr key={index} className="block border-t border-line py-3 first:border-t-0 md:table-row md:first:border-t">
            {columns.map((column) => (
              <td key={column.key} className={cellClass(column.isAmount)}>
                <span aria-hidden="true" className="text-soft 400 md:hidden">{column.label}</span>
                <span className="min-w-0 break-words text-end font-medium md:text-start"><CellText cell={row[column.key]} /></span>
              </td>
            ))}
          </tr>
        ))}
      </tbody>
      {total ? (
        <tfoot className="block border-t-2 border-brand bg-brand-tint font-black text-brand-deep 500/10 100 md:table-footer-group">
          <tr className="block py-3 md:table-row">
            {columns.map((column, index) => (
              <td key={column.key} className={`${cellClass(column.isAmount)} ${index && !total.values[column.key] ? 'max-md:hidden' : ''}`}>
                {index ? <span aria-hidden="true" className="md:hidden">{column.label}</span> : null}
                <span>{index ? total.values[column.key] : total.label}</span>
              </td>
            ))}
          </tr>
        </tfoot>
      ) : null}
    </table>
  );
}
