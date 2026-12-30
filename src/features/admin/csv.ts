import type { AdminRecord } from '@/features/admin/record';

/** Commas and quotes stay inside their cell, and a value can never run as a formula in Excel. */
export function toCsvCell(value: unknown) {
  const text = String(value ?? '');
  const safe = /^[=+@\t\r]|^-(?!\d+(\.\d+)?$)/.test(text) ? `'${text}` : text;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/** The stored values, so that amounts can still be added up in a spreadsheet. */
export function downloadCsv(columns: Array<{ key: string; label: string }>, records: AdminRecord[]) {
  const lines = [columns.map((column) => toCsvCell(column.label)), ...records.map((record) => columns.map((column) => toCsvCell(record[column.key])))];
  const url = URL.createObjectURL(new Blob(['\uFEFF' + lines.map((line) => line.join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8;' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'export.csv';
  link.click();
  URL.revokeObjectURL(url);
}
