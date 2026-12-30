'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Download, Printer } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Facts } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { useRecordText } from '@/features/admin/hooks/use-record-text';
import type { AdminRecord } from '@/features/admin/record';
import type { FieldConfig } from '@/features/admin/resource-config';
import { useReportSettings, type ReportSettings } from '@/features/reports/use-report-settings';
import { formatDate, getMonthName } from '@/lib/calculations';

type Props = {
  title: string;
  reportTitle: string;
  record: AdminRecord;
  fields: FieldConfig[];
  /** Printing and PDFs. */
  canReport: boolean;
  /** Days of a staff member that belong into the report. */
  days?: AdminRecord[];
  onClose: () => void;
  children?: ReactNode;
};

/** Reports are in English, like the signatures below them. */
function getReportFacts(record: AdminRecord, fields: FieldConfig[]) {
  return fields.map(({ name, label, type }) => {
    const value = record[name];
    const isEmpty = value === undefined || value === null || value === '';
    return { label, value: type === 'checkbox' ? (value ? 'Yes' : 'No') : isEmpty ? '-' : type === 'date' ? formatDate(value) : String(value) };
  });
}

export function RecordDetails({ title, reportTitle, record, fields, canReport, days = [], onClose, children }: Props) {
  const t = useTranslations('admin');
  const common = useTranslations('common');
  const text = useRecordText();
  const facts = useMemo(() => text.details(record, fields), [text, record, fields]);
  const period = [record.month ? getMonthName(record.month) : '', record.year].filter(Boolean).join(' ');

  return (
    <Dialog
      wide
      title={title}
      closeLabel={common('close')}
      onClose={onClose}
      footer={canReport ? (
        <ReportButtons
          make={async (kind, settings) => {
            const report = await import('@/features/reports/record-report');
            const content = { title: reportTitle, period, facts: getReportFacts(record, fields), days };
            await (kind === 'print' ? report.printRecord(settings, content) : report.downloadRecordPdf(settings, content));
          }}
        />
      ) : <Button variant="outline" onClick={onClose}>{t('done')}</Button>}
    >
      <Facts items={facts} />
      {children}
    </Dialog>
  );
}

/** Print and PDF; both load their code only when pressed. */
export function ReportButtons({ make, disabled }: { make: (kind: 'print' | 'pdf', settings: ReportSettings) => Promise<unknown>; disabled?: boolean }) {
  const t = useTranslations('admin');
  const getSettings = useReportSettings();
  const [busy, setBusy] = useState(false);

  async function run(kind: 'print' | 'pdf') {
    setBusy(true);
    try {
      await make(kind, await getSettings());
    } catch {
      toast.error(t('reportFailed'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button variant="outline" disabled={busy || disabled} onClick={() => run('print')}><Printer aria-hidden="true" className="h-4 w-4" />{t('print')}</Button>
      <Button busy={busy} disabled={disabled} onClick={() => run('pdf')}>{busy ? null : <Download aria-hidden="true" className="h-4 w-4" />}{t('downloadPdf')}</Button>
    </>
  );
}
