'use client';

import { useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/feedback';
import { RecordDetails } from '@/features/admin/components/record-details';
import { isInFilters, RecordFilters, type Filters } from '@/features/admin/components/record-filters';
import { useRecordText } from '@/features/admin/hooks/use-record-text';
import { getRecordDate, type AdminRecord } from '@/features/admin/record';
import type { FieldConfig } from '@/features/admin/resource-config';
import { AttendanceMarks } from '@/features/staff/components/attendance-marks';
import { usePrayerNames } from '@/features/staff/components/use-prayer-names';
import { getPrayers } from '@/features/staff/staff-list';
import { getPeriodOf } from '@/lib/calculations';

const FACTS: FieldConfig[] = [{ name: 'staffName', label: 'Staff Name', type: 'text' }, { name: 'role', label: 'Role', type: 'select' }];

type Props = { record: AdminRecord; days: AdminRecord[]; canReport: boolean; /** Opens the form for this day. */ onCorrect?: (day: string) => void; onClose: () => void };

/** One staff member with the days that were saved, all or of a month. The report holds the same days. */
export function StaffDetails({ record, days, canReport, onCorrect, onClose }: Props) {
  const t = useTranslations('staffAdmin');
  const text = useRecordText();
  const names = usePrayerNames();
  const [filters, setFilters] = useState<Filters>({});
  const dated = useMemo(() => days.map((day) => ({ ...day, ...getPeriodOf(getRecordDate(day)) }) as AdminRecord), [days]);
  const shown = dated.filter((day) => isInFilters(day, filters));
  const person = useMemo(() => ({ staffName: record.staffName, role: record.role }), [record]);

  return (
    <RecordDetails title={String(record.staffName)} reportTitle="Staff Attendance" record={person} fields={FACTS} canReport={canReport} days={shown} onClose={onClose}>
      <h3 className="mb-3 mt-6 text-subheading">{t('savedDays', { count: shown.length })}</h3>
      <RecordFilters records={dated} value={filters} onChange={setFilters} />
      {shown.length ? (
        <ul className="mt-3 divide-y divide-line border-t border-line">
          {shown.map((day) => (
            <li key={String(day._id)} className="gap-4 py-3 sm:grid sm:grid-cols-[9rem_1fr] sm:items-center">
              <p className="mb-1 font-semibold sm:mb-0">{text.date(getRecordDate(day))}</p>
              <AttendanceMarks prayers={getPrayers(day)} names={names} present={text.option('Present')} absent={text.option('Absent')} notMarked={text.option('NotMarked')} later={text.option('Later')} />
              {onCorrect ? <Button variant="outline" size="sm" className="mt-2 max-md:min-h-11 sm:col-start-2 sm:justify-self-start" onClick={() => onCorrect(getRecordDate(day))}>{t('correctDay')}</Button> : null}
              {day.note ? <p className="mt-1 text-sm text-soft sm:col-start-2">{String(day.note)}</p> : null}
            </li>
          ))}
        </ul>
      ) : <EmptyState>{t('noDays')}</EmptyState>}
    </RecordDetails>
  );
}
