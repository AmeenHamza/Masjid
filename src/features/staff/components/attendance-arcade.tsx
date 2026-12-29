'use client';

import { useEffect, useState } from 'react';
import { SmallArch } from '@/features/home/components/drawings';
import { PRAYER_ORDER, type MarkedStatus, type PrayerKey } from '@/features/staff/attendance';
import { hideComingPrayers, type DueTimes, type ShownStatus } from '@/features/staff/prayer-due';

type Props = { prayers: Record<PrayerKey, MarkedStatus>; dateKey: string; due: DueTimes; /** When the page was made. */ renderedAt: number; names: Record<PrayerKey, string>; words: Record<ShownStatus, string> };

const MARKS = { Present: 'M22 54L32 64L51 42', Absent: 'M25 44L47 66M47 44L25 66', NotMarked: 'M26 55H46' };
const COLORS: Record<ShownStatus, string> = { Present: 'text-brand', Absent: 'text-danger', NotMarked: 'text-soft', Later: 'text-soft' };
const MINUTE_MS = 60_000;

/** The five prayers of today as five doorways: filled with a tick when present, open with a cross when absent, with a dash when nobody marked it, and with the word "later" until its time has come. */
export function AttendanceArcade({ prayers, dateKey, due, renderedAt, names, words }: Props) {
  // The page is stored, so the browser looks at the clock itself.
  const [now, setNow] = useState(renderedAt);
  useEffect(() => {
    const update = () => setNow(Date.now());
    update();
    const timer = window.setInterval(update, MINUTE_MS / 4);
    return () => window.clearInterval(timer);
  }, []);
  const shown = hideComingPrayers(prayers, dateKey, due, now);

  return (
    <dl className="flex gap-1.5 text-center text-sm sm:gap-2">
      {PRAYER_ORDER.map((prayer) => {
        const status = shown[prayer];
        return (
          <div key={prayer} data-status={status} className="flex min-w-0 flex-1 flex-col-reverse gap-1.5 sm:w-16 sm:flex-none">
            <dt>{names[prayer]}</dt>
            <dd className={`relative ${COLORS[status]}`}>
              <svg aria-hidden="true" viewBox="0 0 72 82" className="mx-auto h-16 w-auto max-w-full">
                <SmallArch isFilled={status === 'Present'} isFaint={status === 'Later'} />
                {status === 'Later' ? null : <path d={MARKS[status]} fill="none" strokeWidth="6" className={status === 'Present' ? 'stroke-on-brand' : 'stroke-current'} />}
              </svg>
              <span className={status === 'Later' ? 'absolute inset-x-0 bottom-2.5' : 'sr-only'}>{words[status]}</span>
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
