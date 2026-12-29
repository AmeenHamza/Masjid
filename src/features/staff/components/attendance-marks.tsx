import { PRAYER_ORDER, type PrayerKey } from '@/features/staff/attendance';
import type { ShownStatus } from '@/features/staff/prayer-due';

type Props = { prayers: Partial<Record<PrayerKey, ShownStatus>>; names: Record<PrayerKey, string>; present: string; absent: string; /** For a prayer whose time has not come. */ later?: string };

/** The five prayers of a day. The marks differ in shape as well as in colour. */
export function AttendanceMarks({ prayers, names, present, absent, later }: Props) {
  return (
    <dl className="grid grid-cols-5 gap-1 text-center text-sm">
      {PRAYER_ORDER.map((prayer) => {
        const status = prayers[prayer];
        return (
          <div key={prayer}>
            <dt className="text-soft">{names[prayer]}</dt>
            {status === 'Later' ? <dd className="text-soft">{later}</dd> : <dd className={status === 'Absent' ? 'font-semibold text-danger' : 'font-semibold text-brand'}>
              <span aria-hidden="true">{status === 'Present' ? '✓' : status === 'Absent' ? '✕' : '–'}</span>
              <span className="sr-only">{status ? (status === 'Present' ? present : absent) : '-'}</span>
            </dd>}
          </div>
        );
      })}
    </dl>
  );
}
