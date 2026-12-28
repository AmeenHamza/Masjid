'use client';

import { usePrayers } from '@/features/courtyard/components/prayer-provider';
import { formatCountdown } from '@/features/prayer-times/prayer-moment';

/** "Next prayer" in front of its name, except while the visitor looks at another prayer. */
export const NextWord = ({ next }: { next: string }) => <>{usePrayers().chosen ? '' : next}</>;

/** The line above the next prayer, or below it in Urdu, where the name itself begins with "next prayer". Its height never changes, so nothing moves when the time arrives. */
export function PrayerCountdown({ texts, isBelow = false }: { texts: { next: string; chosen: string; startsIn: string; back: string }; isBelow?: boolean }) {
  const { moment, chosen, choose } = usePrayers();
  return (
    <div className="flex min-h-11 flex-wrap items-center gap-x-6 text-lg rtl:justify-center">
      {chosen ? (
        <>
          <span>{texts.chosen}</span>
          <button type="button" onClick={() => choose(null)} className="min-h-11 underline underline-offset-4">{texts.back}</button>
        </>
      ) : (
        <>
          {isBelow ? null : <span>{texts.next}</span>}
          <span className={moment ? '' : 'invisible'}>
            {texts.startsIn} <bdi dir="ltr" lang="en" role="timer" className="font-semibold tabular-nums">{formatCountdown(moment?.secondsLeft ?? 0)}</bdi>
          </span>
        </>
      )}
    </div>
  );
}
