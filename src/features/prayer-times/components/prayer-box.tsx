'use client';

import { useEffect, useState } from 'react';
import { formatPrayerTimeParts, getActivePrayerKey, type PrayerKey } from '@/features/prayer-times/prayer-activity';
import { rememberPrayers } from '@/features/pwa/prayer-store';
import { MASJID_TIME_ZONE } from '@/lib/calculations';

type Props = {
  /** The day these times were put on the page. */
  day: string;
  prayers: Record<PrayerKey, string>;
  names: Record<PrayerKey, string>;
  texts: { heading: string; missing: string; missingNote: string };
};

const PRAYERS: PrayerKey[] = ['fajr', 'zohar', 'asr', 'maghrib', 'isha', 'juma'];

export function PrayerBox({ day, prayers, names, texts }: Props) {
  // The page is stored, so only the visitor's browser knows what time it is.
  const [active, setActive] = useState<PrayerKey | null>(null);

  useEffect(() => rememberPrayers({ prayers, day }), [prayers, day]);

  useEffect(() => {
    const update = () => setActive(getActivePrayerKey(prayers, new Date(), MASJID_TIME_ZONE));
    update();
    const timer = window.setInterval(update, 20_000);
    return () => window.clearInterval(timer);
  }, [prayers]);

  return (
    <section className="rounded-panel bg-night p-5 text-on-night">
      <h2 className="text-heading">{texts.heading}</h2>
      <dl className="mt-4 grid gap-2">
        {PRAYERS.map((key) => {
          const { time, period } = formatPrayerTimeParts(prayers[key]);
          return (
            <div key={key} data-active={active === key || undefined} className="flex items-center justify-between rounded-control bg-on-night/10 px-4 py-3 data-[active]:bg-brand data-[active]:text-on-brand">
              <dt className="font-bold">{names[key]}</dt>
              <dd className="text-lg font-semibold tabular-nums">{time ? <bdi dir="ltr">{time} {period}</bdi> : <span className="text-sm">{texts.missing}</span>}</dd>
            </div>
          );
        })}
      </dl>
      {PRAYERS.some((key) => !prayers[key]) ? <p className="mt-4 text-sm leading-6 text-on-night">{texts.missingNote}</p> : null}
    </section>
  );
}
