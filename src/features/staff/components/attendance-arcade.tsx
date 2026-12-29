import { SmallArch } from '@/features/home/components/drawings';
import { PRAYER_ORDER, type AttendanceStatus, type PrayerKey } from '@/features/staff/attendance';

type Props = { prayers: Record<PrayerKey, AttendanceStatus>; names: Record<PrayerKey, string>; present: string; absent: string };

/** The five prayers of today as five doorways: filled with a tick when present, open with a cross when absent. */
export function AttendanceArcade({ prayers, names, present, absent }: Props) {
  return (
    <dl className="flex gap-1.5 text-center text-sm sm:gap-2">
      {PRAYER_ORDER.map((prayer) => {
        const isPresent = prayers[prayer] === 'Present';
        return (
          <div key={prayer} className="flex min-w-0 flex-1 flex-col-reverse gap-1.5 sm:w-16 sm:flex-none">
            <dt>{names[prayer]}</dt>
            <dd className={isPresent ? 'text-brand' : 'text-danger'}>
              <svg aria-hidden="true" viewBox="0 0 72 82" className="mx-auto h-16 w-auto max-w-full">
                <SmallArch isFilled={isPresent} />
                <path d={isPresent ? 'M22 54L32 64L51 42' : 'M25 44L47 66M47 44L25 66'} fill="none" strokeWidth="6" className={isPresent ? 'stroke-on-brand' : 'stroke-current'} />
              </svg>
              <span className="sr-only">{isPresent ? present : absent}</span>
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
