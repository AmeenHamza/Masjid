'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Field, Select } from '@/components/ui/control';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState, Loading, Notice } from '@/components/ui/feedback';
import { useReportSettings } from '@/features/reports/use-report-settings';
import { PRAYER_ORDER, type PrayerKey, type StaffRole } from '@/features/staff/attendance';
import { countStatus, type ShownMonth } from '@/features/staff/prayer-due';
import { AttendanceMarks } from '@/features/staff/components/attendance-marks';
import type { Locale } from '@/i18n/config';
import { formatDate, formatMonthName, getCurrentPeriod } from '@/lib/calculations';

export type AttendanceTexts = Record<'details' | 'present' | 'absent' | 'notMarked' | 'later' | 'month' | 'year' | 'totals' | 'none' | 'loading' | 'recordsUnavailable' | 'print' | 'download' | 'close' | 'reportFailed', string> & { prayers: Record<PrayerKey, string> };

export type AttendanceMonthProps = { role: StaffRole; heading: string; locale: Locale; texts: AttendanceTexts; onClose: () => void };

const MONTHS = Array.from({ length: 12 }, (_, index) => index + 1);

/** The attendance of one role, a month at a time. */
export function AttendanceMonth({ role, heading, locale, texts, onClose }: AttendanceMonthProps) {
  const getSettings = useReportSettings();
  const [{ month, year }, setPeriod] = useState(() => getCurrentPeriod());
  const [data, setData] = useState<ShownMonth | null | 'loading'>('loading');
  const [reportFailed, setReportFailed] = useState(false);

  useEffect(() => {
    let isCurrent = true;
    setData('loading');
    fetch(`/api/public/staff-attendance/history?role=${role}&month=${month}&year=${year}`)
      .then((response) => (response.ok ? response.json() : null))
      .catch(() => null)
      .then((result) => { if (isCurrent) setData(result); });
    return () => { isCurrent = false; };
  }, [role, month, year]);

  const loaded = data === 'loading' ? null : data;

  async function report(kind: 'print' | 'pdf') {
    if (!loaded) return;
    setReportFailed(false);
    try {
      const { printAttendance, downloadAttendancePdf } = await import('@/features/reports/attendance-report');
      await (kind === 'print' ? printAttendance : downloadAttendancePdf)(await getSettings(), loaded);
    } catch {
      setReportFailed(true);
    }
  }

  return (
    <Dialog
      wide
      title={heading}
      closeLabel={texts.close}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" disabled={!loaded} onClick={() => report('print')}>{texts.print}</Button>
          <Button disabled={!loaded} onClick={() => report('pdf')}>{texts.download}</Button>
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3 sm:max-w-sm">
        <Field label={texts.month}>
          <Select name="month" value={month} onChange={(event) => setPeriod({ year, month: Number(event.target.value) })}>
            {MONTHS.map((value) => <option key={value} value={value}>{formatMonthName(value, locale)}</option>)}
          </Select>
        </Field>
        <Field label={texts.year}>
          <Select name="year" value={year} onChange={(event) => setPeriod({ month, year: Number(event.target.value) })}>
            {[-2, -1, 0].map((offset) => <option key={offset} value={getCurrentPeriod().year + offset}>{getCurrentPeriod().year + offset}</option>)}
          </Select>
        </Field>
      </div>
      {reportFailed ? <Notice tone="danger" className="mt-4">{texts.reportFailed}</Notice> : null}
      <div className="mt-4 min-h-64">
        {data === 'loading' ? <Loading>{texts.loading}</Loading> : null}
        {data === null ? <Notice tone="danger">{texts.recordsUnavailable}</Notice> : null}
        {loaded && !loaded.days.length ? <EmptyState>{texts.none}</EmptyState> : null}
        {loaded?.days.length ? <MonthDays month={loaded} locale={locale} texts={texts} /> : null}
      </div>
    </Dialog>
  );
}

function MonthDays({ month, locale, texts }: { month: ShownMonth; locale: Locale; texts: AttendanceTexts }) {
  const { days } = month;
  const hasUnmarked = PRAYER_ORDER.some((prayer) => countStatus(month, prayer, 'NotMarked'));
  return (
    <>
      <h3 className="font-semibold">{texts.totals}</h3>
      <dl className="mt-2 grid grid-cols-5 gap-1 text-center text-sm">
        {PRAYER_ORDER.map((prayer) => (
          <div key={prayer} className="bg-sunken py-2">
            <dt>{texts.prayers[prayer]}</dt>
            <dd className="font-semibold text-brand"><span className="sr-only">{texts.present}: </span>✓ {countStatus(month, prayer, 'Present')}</dd>
            <dd className="font-semibold text-danger"><span className="sr-only">{texts.absent}: </span>✕ {countStatus(month, prayer, 'Absent')}</dd>
            {hasUnmarked ? <dd className="text-soft"><span className="sr-only">{texts.notMarked}: </span>– {countStatus(month, prayer, 'NotMarked')}</dd> : null}
          </div>
        ))}
      </dl>
      {hasUnmarked ? <p className="mt-2 text-sm text-soft">– {texts.notMarked}</p> : null}
      <ul className="mt-4 divide-y divide-line border-t border-line">
        {days.map((day) => (
          <li key={day.dateKey} className="gap-4 py-3 sm:grid sm:grid-cols-[9rem_1fr] sm:items-center">
            <p className="mb-1 font-semibold sm:mb-0">{formatDate(day.dateKey, locale === 'ur' ? { locale: 'ur-PK' } : {})}</p>
            <AttendanceMarks prayers={day.prayers} names={texts.prayers} present={texts.present} absent={texts.absent} notMarked={texts.notMarked} later={texts.later} />
          </li>
        ))}
      </ul>
    </>
  );
}
