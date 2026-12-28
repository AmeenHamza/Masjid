import { PRAYER_ORDER, type AttendanceStatus, type PrayerKey } from '@/features/staff/attendance';

type Props = { prayers: Partial<Record<PrayerKey, AttendanceStatus>>; names: Record<PrayerKey, string>; present: string; absent: string };

/** The five prayers of a day. The marks differ in shape as well as in colour. */
export function AttendanceMarks({ prayers, names, present, absent }: Props) {
  return (
    <dl className="grid grid-cols-5 gap-1 text-center text-sm">
      {PRAYER_ORDER.map((prayer) => {
        const status = prayers[prayer];
        return (
          <div key={prayer}>
            <dt className="text-soft">{names[prayer]}</dt>
            <dd className={status === 'Absent' ? 'font-semibold text-danger' : 'font-semibold text-brand'}>
              <span aria-hidden="true">{status === 'Present' ? '✓' : status === 'Absent' ? '✕' : '–'}</span>
              <span className="sr-only">{status ? (status === 'Present' ? present : absent) : '-'}</span>
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
