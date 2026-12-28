'use client';

import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardTitle } from '@/components/ui/card';
import { Field, Input, Select, Textarea } from '@/components/ui/control';
import { EmptyState, Notice } from '@/components/ui/feedback';
import { useRecordText } from '@/features/admin/hooks/use-record-text';
import { getRecordDate, type AdminRecord } from '@/features/admin/record';
import { send } from '@/features/admin/send';
import { ATTENDANCE_FIELDS, PRAYER_ORDER, type AttendanceStatus, type PrayerKey } from '@/features/staff/attendance';
import { usePrayerNames } from '@/features/staff/components/use-prayer-names';
import { getDaysOf, getPrayers, getStaffKey } from '@/features/staff/staff-list';
import { getTodayKey } from '@/lib/calculations';

type Day = { prayers: Record<PrayerKey, AttendanceStatus>; note: string };
type Props = { apiPath: string; records: AdminRecord[]; staff: AdminRecord[]; onSaved: () => Promise<unknown> };

/** The day as it is saved, else everybody present: only an absence has to be marked. */
function readDay(records: AdminRecord[], member: AdminRecord | undefined, date: string): Day {
  const saved = member && getDaysOf(records, member).find((record) => getRecordDate(record) === date);
  const marks: Partial<Record<PrayerKey, AttendanceStatus>> = saved ? getPrayers(saved) : {};
  return { prayers: Object.fromEntries(PRAYER_ORDER.map((prayer) => [prayer, marks[prayer] ?? 'Present'])) as Day['prayers'], note: String(saved?.note ?? '') };
}

/** Marks the five prayers of one staff member for a day, or corrects a day that is already saved. */
export function AttendanceForm({ apiPath, records, staff, onSaved }: Props) {
  const t = useTranslations('staffAdmin');
  const common = useTranslations('common');
  const toasts = useTranslations('toast');
  const text = useRecordText();
  const names = usePrayerNames();
  const [staffKey, setStaffKey] = useState('');
  const [date, setDate] = useState(getTodayKey);
  const [day, setDay] = useState<Day>(() => readDay([], undefined, ''));
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const find = (key: string) => staff.find((member) => getStaffKey(member) === key);

  function choose(key: string, nextDate: string) {
    setStaffKey(key);
    setDate(nextDate);
    setDay(readDay(records, find(key), nextDate));
    setProblem('');
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    const member = find(staffKey);
    if (!member) return setProblem(t('chooseStaff'));
    setBusy(true);
    const marks = Object.fromEntries(PRAYER_ORDER.map((prayer) => [ATTENDANCE_FIELDS[prayer], day.prayers[prayer]]));
    const result = await send(apiPath, 'POST', { staffName: member.staffName, role: member.role, dateKey: date, note: day.note, ...marks });
    if (result.ok) {
      setProblem('');
      toast.success(t('attendanceSaved', { name: String(member.staffName), date: text.date(date) }));
      await onSaved();
    } else {
      setProblem(result.message || toasts('unableToSaveRecord'));
    }
    setBusy(false);
  }

  return (
    <Card>
      <CardTitle note={t('markNote')}>{t('mark')}</CardTitle>
      {staff.length ? (
        <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          <Field label={t('name')}>
            <Select name="staff" required value={staffKey} onChange={(event) => choose(event.target.value, date)}>
              <option value="">{t('chooseStaff')}</option>
              {staff.map((member) => <option key={getStaffKey(member)} value={getStaffKey(member)}>{`${member.staffName} — ${text.option(String(member.role ?? '-'))}`}</option>)}
            </Select>
          </Field>
          <Field label={common('date')}><Input name="date" type="date" required value={date} onChange={(event) => choose(staffKey, event.target.value)} /></Field>
          <div className="grid gap-3 sm:col-span-2 sm:grid-cols-3 lg:grid-cols-5">
            {PRAYER_ORDER.map((prayer) => (
              <fieldset key={prayer} className="min-w-0">
                <legend className="mb-1.5 text-sm font-medium">{names[prayer]}</legend>
                <div className="grid grid-cols-2">
                  {(['Present', 'Absent'] as const).map((status) => (
                    <label key={status} className="relative cursor-pointer">
                      <input type="radio" name={prayer} value={status} checked={day.prayers[prayer] === status} onChange={() => setDay({ ...day, prayers: { ...day.prayers, [prayer]: status } })} className="peer sr-only" />
                      <span className={`grid min-h-11 place-items-center border border-line-strong px-1 text-center text-sm font-medium transition-colors duration-quick peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 ${status === 'Present' ? 'peer-checked:bg-brand' : 'peer-checked:bg-danger'} peer-checked:text-on-brand`}>{text.option(status)}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
          </div>
          <Field label={common('note')} className="sm:col-span-2"><Textarea name="note" value={day.note} onChange={(event) => setDay({ ...day, note: event.target.value })} /></Field>
          {problem ? <Notice tone="danger" className="sm:col-span-2">{problem}</Notice> : null}
          <div><Button type="submit" busy={busy}>{t('saveAttendance')}</Button></div>
        </form>
      ) : <EmptyState>{t('noStaff')}</EmptyState>}
    </Card>
  );
}
