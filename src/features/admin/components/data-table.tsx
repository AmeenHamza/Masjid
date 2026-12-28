'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  useReactTable
} from '@tanstack/react-table';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type DataTableProps<TData> = {
  columns: ColumnDef<TData, unknown>[];
  data: TData[];
  searchKey?: string;
  canExport: boolean;
};

const ROWS_PER_PAGE = 25;

/** Commas and quotes stay inside their cell, and a value can never run as a formula in Excel. */
function toCsvCell(value: unknown) {
  const text = String(value ?? '');
  const safe = /^[=+@\t\r]|^-(?!\d+(\.\d+)?$)/.test(text) ? `'${text}` : text;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export function DataTable<TData extends Record<string, unknown>>({ columns, data, searchKey, canExport }: DataTableProps<TData>) {
  const t = useTranslations('recordsPage');
  const [globalFilter, setGlobalFilter] = useState('');

  const filteredData = useMemo(() => {
    if (!searchKey || !globalFilter) return data;
    const term = globalFilter.toLowerCase();
    return data.filter((row) => String(row[searchKey]).toLowerCase().includes(term));
  }, [data, globalFilter, searchKey]);

  const pageCount = Math.max(1, Math.ceil(filteredData.length / ROWS_PER_PAGE));
  const table = useReactTable({
    data: filteredData,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    // Saving one record must not throw the user back to the first page.
    autoResetPageIndex: false,
    initialState: { pagination: { pageSize: ROWS_PER_PAGE } }
  });

  // Filters and deletions can leave fewer pages than the one being looked at.
  const { pageIndex } = table.getState().pagination;
  useEffect(() => {
    if (pageIndex >= pageCount) table.setPageIndex(pageCount - 1);
  }, [pageIndex, pageCount, table]);

  function exportCsv() {
    const csvColumns = columns.filter((column) => column.id !== 'actions');
    const rows = [csvColumns.map((column) => toCsvCell(column.header)).join(',')];
    filteredData.forEach((row) => {
      rows.push(csvColumns.map((column) => toCsvCell(row[(column as { accessorKey?: string }).accessorKey || ''])).join(','));
    });
    const blob = new Blob(['\uFEFF' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'export.csv';
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <Input value={globalFilter} onChange={(event) => {
            setGlobalFilter(event.target.value);
            table.setPageIndex(0);
          }} placeholder="Search..." className="w-full" />
        {canExport ? <Button variant="outline" onClick={exportCsv} className="w-full sm:w-auto">Export CSV</Button> : null}
      </div>
      <div className="grid gap-3 md:hidden">
        {table.getRowModel().rows.map((row) => (
          <div key={row.id} className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="grid gap-3">
              {row.getVisibleCells().map((cell) => {
                if (cell.column.id === 'actions') {
                  return (
                    <div key={cell.id} className="pt-1">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </div>
                  );
                }

                return (
                  <div key={cell.id} className="rounded-2xl bg-slate-50 px-3 py-2">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-500">
                      {String(cell.column.columnDef.header ?? '')}
                    </div>
                    <div className="mt-1 text-sm font-medium text-slate-800">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="hidden overflow-x-auto rounded-3xl border border-slate-200 bg-white shadow-sm md:block">
        <table className="min-w-[900px] w-full text-sm">
          <thead className="bg-slate-50 text-left">
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <th key={header.id} className="px-4 py-3 font-semibold text-slate-600 whitespace-nowrap">
                    {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id} className="border-t border-slate-200">
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className="px-4 py-3 align-top text-slate-700">
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pageCount > 1 ? (
        <nav aria-label={t('pages')} className="flex items-center justify-between gap-3 text-sm">
          <Button variant="outline" disabled={!table.getCanPreviousPage()} onClick={() => table.previousPage()}>{t('previous')}</Button>
          <span>{t('position', { page: pageIndex + 1, count: pageCount })}</span>
          <Button variant="outline" disabled={!table.getCanNextPage()} onClick={() => table.nextPage()}>{t('next')}</Button>
        </nav>
      ) : null}
    </div>
  );
}
