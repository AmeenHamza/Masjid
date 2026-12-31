'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/control';
import { EmptyState } from '@/components/ui/feedback';
import { Pager } from '@/components/ui/pager';
import { downloadCsv } from '@/features/admin/csv';
import type { AdminRecord } from '@/features/admin/record';
import { isUrdu } from '@/features/content/written-words';
import { cn } from '@/lib/utils';

export type Column = {
  key: string;
  label: string;
  /** Text to show and to search. */
  text: (record: AdminRecord) => string;
  /** Instead of the plain text. */
  show?: (record: AdminRecord) => ReactNode;
  isNumber?: boolean;
  /** Not listed, but still searched and exported. */
  isDetail?: boolean;
};

type DataTableProps = {
  caption: string;
  columns: Column[];
  records: AdminRecord[];
  actions: (record: AdminRecord) => ReactNode;
  canExport: boolean;
};

const ROWS_PER_PAGE = 25;

/** A table on wide screens; on phones and tablets every record becomes a block of names and values. */
export function DataTable({ caption, columns, records, actions, canExport }: DataTableProps) {
  const t = useTranslations('recordsPage');
  const common = useTranslations('common');
  const admin = useTranslations('admin');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const found = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return records;
    return records.filter((record) => columns.some((column) => `${column.text(record)} ${record[column.key] ?? ''}`.toLowerCase().includes(term)));
  }, [records, columns, search]);

  const listed = columns.filter((column) => !column.isDetail);
  const pageCount = Math.max(1, Math.ceil(found.length / ROWS_PER_PAGE));
  // Filters and deletions can leave fewer pages than the one being looked at.
  const current = Math.min(page, pageCount);
  const shown = found.slice((current - 1) * ROWS_PER_PAGE, current * ROWS_PER_PAGE);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} aria-label={common('search')} placeholder={common('search')} className="w-auto min-w-0 flex-1" />
        {canExport ? <Button variant="outline" onClick={() => downloadCsv(columns, found)}>{common('exportCsv')}</Button> : null}
      </div>
      {shown.length ? (
        <div className="xl:overflow-x-auto xl:border xl:border-line">
          <table className="records-table" role="table">
            <caption className="sr-only">{caption}</caption>
            <thead>
              <tr role="row">
                {listed.map((column) => <th key={column.key} role="columnheader" scope="col" className={cn(column.isNumber && 'xl:text-end')}>{column.label}</th>)}
                <th role="columnheader" scope="col">{admin('actions')}</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((record) => (
                <tr key={String(record._id)} role="row">
                  {listed.map((column) => (
                    <td key={column.key} role="cell" data-label={column.label} className={cn(column.isNumber && 'tabular-nums xl:whitespace-nowrap xl:text-end')}>
                      <span className="min-w-0 break-words">{column.show?.(record) ?? <bdi lang={isUrdu(column.text(record)) ? 'ur' : undefined}>{column.text(record)}</bdi>}</span>
                    </td>
                  ))}
                  <td role="cell"><div className="flex flex-wrap gap-2 xl:flex-nowrap xl:[&>*]:whitespace-nowrap">{actions(record)}</div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <EmptyState>{records.length ? t('empty') : admin('noRecordsFound')}</EmptyState>}
      <Pager page={current} count={pageCount} onChange={setPage} />
    </div>
  );
}
