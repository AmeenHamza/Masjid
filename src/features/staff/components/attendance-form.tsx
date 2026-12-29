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
import { ATTENDANCE_FIELDS, PRAYER_ORDER, type AttendanceStatus, type MarkedStatus, type PrayerKey } from '@/features/staff/attendance';
import { isComing, type DueTimes } from '@/features/staff/prayer-due';
import { usePrayerNames } from '@/features/staff/components/use-prayer-names';
import { getDaysOf, getPrayers, getStaffKey } from '@/features/staff/staff-list';
import type { UnmarkedRule } from '@/features/site-options/options';
import { getTodayKey } from '@/lib/calculations';

type Day = { prayers: Record<PrayerKey, MarkedStatus>; note: string; isSaved: boolean };
/** A day that is chosen from the list of saved days. */
export type ChosenDay = { staffKey: string; date: string; /** So the same day can be opened again. */ openedAt: number };
type Props = { apiPath: string; records: AdminRecord[]; staff: AdminRecord[]; unmarked: UnmarkedRule; /** When the prayers of today begin. */ due: DueTimes; now: number; chosen?: ChosenDay; onSaved: () => Promise<unknown> };

/** The day as it is saved. What nobody marked follows the rule of the site: usually only an absence has to be marked. */
function readDay(records: AdminRecord[], member: AdminRecord | undefined, date: string, unmarked: UnmarkedRule): Day {
  const saved = member && getDaysOf(records, member).find((record) => getRecordDate(record) === date);
  const marks = (saved ? getPrayers(saved) : {}) as Partial<Record<PrayerKey, AttendanceStatus>>;
  return { prayers: Object.fromEntries(PRAYER_ORDER.map((prayer) => [prayer, marks[prayer] ?? unmarked])) as Day['prayers'], note: String(saved?.note ?? ''), isSaved: Boolean(saved) };
}

const STATUSES: Record<UnmarkedRule, MarkedStatus[]> = { Present: ['Present', 'Absent'], NotMarked: ['Present', 'Absent', 'NotMarked'] };
const CHECKED: Record<MarkedStatus, string> = { Present: 'peer-checked:bg-brand peer-checked:text-on-brand', Absent: 'peer-checked:bg-danger peer-checked:text-on-brand', NotMarked: 'peer-checked:bg-sunken peer-checked:underline' };

/** Marks the five prayers of one staff member for a day, or corrects a day that is already saved. */
export function AttendanceForm({ apiPath, records, staff, unmarked, due, now, chosen, onSaved }: Props) {
  const t = useTranslations('staffAdmin');
  const common = useTranslations('common');
  const toasts = useTranslations('toast');
  const text = useRecordText();
  const names = usePrayerNames();
  const find = (key: string) => staff.find((member) => getStaffKey(member) === key);
  const [staffKey, setStaffKey] = useState(chosen?.staffKey ?? '');
  const [date, setDate] = useState(chosen?.date ?? getTodayKey());
  const [day, setDay] = useState<Day>(() => readDay(records, find(staffKey), date, unmarked));
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  const isLater = (prayer: PrayerKey) => isComing(prayer, date, due, now);

  function choose(key: string, nextDate: string) {
    setStaffKey(key);
    setDate(nextDate);
    setDay(readDay(records, find(key), nextDate, unmarked));
    setProblem('');
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    const member = find(staffKey);
    if (!member) return setProblem(t('chooseStaff'));
    setBusy(true);
    const marks = Object.fromEntries(PRAYER_ORDER.map((prayer) => [ATTENDANCE_FIELDS[prayer], isLater(prayer) || day.prayers[prayer] === 'NotMarked' ? null : day.prayers[prayer]]));
    const result = await send(apiPath, 'POST', { staffName: member.staffName, role: member.role, dateKey: date, note: day.note, ...marks });
    if (result.ok) {
      setProblem('');
      setDay({ ...day, isSaved: true });
      toast.success(t('attendanceSaved', { name: String(member.staffName), date: text.date(date) }));
      await onSaved();
    } else {
      setProblem(result.message || toasts('unableToSaveRecord'));
    }
    setBusy(false);
  }

  return (
    <Card>
      <CardTitle note={t(unmarked === 'NotMarked' ? 'markNoteUnmarked' : 'markNote')}>{t('mark')}</CardTitle>
      {staff.length ? (
        <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          <Field label={t('name')}>
            <Select name="staff" required value={staffKey} onChange={(event) => choose(event.target.value, date)}>
              <option value="">{t('chooseStaff')}</option>
              {staff.map((member) => <option key={getStaffKey(member)} value={getStaffKey(member)}>{`${member.staffName} — ${text.option(String(member.role ?? '-'))}`}</option>)}
            </Select>
          </Field>
          <Field label={common('date')}><Input name="date" type="date" required max={getTodayKey()} value={date} onChange={(event) => choose(staffKey, event.target.value)} /></Field>
          {staffKey && !day.isSaved ? <p role="status" className="text-sm text-soft sm:col-span-2">{t('notSaved')}</p> : null}
          {PRAYER_ORDER.some(isLater) ? <p className="text-sm text-soft sm:col-span-2">{t('laterNote')}</p> : null}
          <div className="grid gap-3 sm:col-span-2 sm:grid-cols-3 lg:grid-cols-5">
            {PRAYER_ORDER.map((prayer) => (
              <fieldset key={prayer} className="min-w-0">
                <legend className="mb-1.5 text-sm font-medium">{names[prayer]}</legend>
                {isLater(prayer) ? <p className="grid min-h-11 place-items-center border border-dashed border-line-strong px-1 text-sm text-soft">{text.option('Later')}</p> : <div className="grid grid-cols-2">
                  {STATUSES[unmarked].map((status) => (
                    <label key={status} className={`relative cursor-pointer ${status === 'NotMarked' ? 'col-span-2' : ''}`}>
                      <input type="radio" name={prayer} value={status} checked={day.prayers[prayer] === status} onChange={() => setDay({ ...day, prayers: { ...day.prayers, [prayer]: status } })} className="peer sr-only" />
                      <span className={`grid min-h-11 place-items-center border border-line-strong px-1 text-center text-sm font-medium transition-colors duration-quick peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 ${CHECKED[status]}`}>{text.option(status)}</span>
                    </label>
                  ))}
                </div>}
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
