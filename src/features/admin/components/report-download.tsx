'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Download } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import type { AdminRecord } from '@/features/admin/record';
import type { FieldConfig } from '@/features/admin/resource-config';
import type { ReportColumn, ReportTotal } from '@/features/reports/monthly-report-pdf';
import { downloadRecordsReport, toReportColumns } from '@/features/reports/records-report';
import { useReportSettings } from '@/features/reports/use-report-settings';

type Props = {
  title: string;
  periodLabel: string;
  records: AdminRecord[];
  /** Either the fields of a form, or ready-made columns. */
  fields?: FieldConfig[];
  columns?: ReportColumn[];
  totals?: ReportTotal[];
  /** Totals that are read when the report is made. */
  loadTotals?: () => Promise<ReportTotal[]>;
};

/** A PDF of the records that are listed right now. */
export function ReportDownload({ title, periodLabel, records, fields = [], columns, totals, loadTotals }: Props) {
  const t = useTranslations('admin');
  const getSettings = useReportSettings();
  const [busy, setBusy] = useState(false);

  async function download() {
    setBusy(true);
    try {
      await downloadRecordsReport({ settings: await getSettings(), title, periodLabel, columns: columns ?? toReportColumns(fields), rows: records, totals: loadTotals ? await loadTotals() : totals });
    } catch {
      toast.error(t('reportFailed'));
    } finally {
      setBusy(false);
    }
  }

  return <Button variant="outline" onClick={download} busy={busy} disabled={!records.length}>{busy ? null : <Download aria-hidden="true" className="h-4 w-4" />}{t('downloadReport')}</Button>;
}
