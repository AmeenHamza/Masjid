'use client';

import { useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Download, Printer } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { UrduWords } from '@/features/content/components/words';
import { RecordFacts } from '@/features/admin/components/record-facts';
import type { AdminRecord } from '@/features/admin/record';
import type { FieldConfig } from '@/features/admin/resource-config';
import { getMedia } from '@/features/media/record-media';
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

/** Reports are in English, like the signatures below them. A picture is drawn above them; its long address helps nobody on paper. */
function getReportFacts(record: AdminRecord, fields: FieldConfig[]) {
  return fields.filter(({ type }) => type !== 'media-upload').map(({ name, label, type }) => {
    const value = record[name];
    const isEmpty = value === undefined || value === null || value === '';
    return { label, value: type === 'checkbox' ? (value ? 'Yes' : 'No') : isEmpty ? '-' : type === 'date' ? formatDate(value) : String(value) };
  });
}

export function RecordDetails({ title, reportTitle, record, fields, canReport, days = [], onClose, children }: Props) {
  const t = useTranslations('admin');
  const common = useTranslations('common');
  const period = [record.month ? getMonthName(record.month) : '', record.year].filter(Boolean).join(' ');

  return (
    <Dialog
      wide
      title={typeof title === 'string' ? <UrduWords>{title}</UrduWords> : title}
      closeLabel={common('close')}
      onClose={onClose}
      footer={canReport ? (
        <ReportButtons
          make={async (kind, settings) => {
            const report = await import('@/features/reports/record-report');
            const content = { title: reportTitle, period, facts: getReportFacts(record, fields), days, pictures: fields.filter(({ type }) => type === 'media-upload').flatMap(({ name }) => getMedia(record, name) ?? []) };
            await (kind === 'print' ? report.printRecord(settings, content) : report.downloadRecordPdf(settings, content));
          }}
        />
      ) : <Button variant="outline" onClick={onClose}>{t('done')}</Button>}
    >
      <RecordFacts record={record} fields={fields} />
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
