import type { AdminRecord } from '@/features/admin/record';
import type { FieldConfig } from '@/features/admin/resource-config';
import type { ReportColumn, ReportTotal } from '@/features/reports/monthly-report-pdf';
import type { ReportSettings } from '@/features/reports/use-report-settings';
import { sumAmounts } from '@/lib/calculations';

/** A report shows the fields of the form, without the addresses of pictures. */
export function toReportColumns(fields: FieldConfig[]): ReportColumn[] {
  return fields.filter(({ type }) => type !== 'media-upload').map(({ name, label, type }) => ({
    key: name,
    label,
    type: name.toLowerCase() === 'amount' ? 'amount' : type === 'date' ? 'date' : type === 'number' ? 'number' : 'text'
  }));
}

type RecordsReport = { settings: ReportSettings; title: string; periodLabel: string; columns: ReportColumn[]; rows: AdminRecord[]; totals?: ReportTotal[] };

export async function downloadRecordsReport({ settings, title, periodLabel, columns, rows, totals }: RecordsReport) {
  const { buildMonthlyReportPdf } = await import('@/features/reports/monthly-report-pdf');
  const hasAmount = columns.some((column) => column.type === 'amount');
  const pdf = buildMonthlyReportPdf({
    siteTitle: settings.siteTitle,
    reportTitle: title,
    periodLabel,
    columns,
    rows,
    totals: totals ?? (hasAmount ? [{ label: 'Total Amount', value: sumAmounts(rows) }] : []),
    paperSettings: settings
  });
  pdf.save(`${title}-${periodLabel}`.replace(/[^\p{L}\p{N}]+/gu, '-').toLowerCase() + '.pdf');
}
