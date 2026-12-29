'use client';

import { useEffect, useState } from 'react';
import { buttonStyle } from '@/components/ui/button-style';
import { formatPrayerTime, type PrayerKey } from '@/features/prayer-times/prayer-activity';
import { getPrayersOn, readPrayers, type StoredPrayers } from '@/features/pwa/prayer-store';
import type { Locale } from '@/i18n/config';
import { formatDate, getTodayKey } from '@/lib/calculations';

type Props = { locale: Locale; names: Record<PrayerKey, string>; texts: { heading: string; from: string; old: string; maghribToday: string; none: string; retry: string } };

/** The prayer times this visitor saw last, always with the day they are from. */
export function OfflinePrayers({ locale, names, texts }: Props) {
  const [stored, setStored] = useState<StoredPrayers | null>(null);
  useEffect(() => setStored(readPrayers()), []);

  const today = getTodayKey();
  const isOld = stored?.day !== today;
  const prayers = stored && getPrayersOn(today, stored);

  return (
    <section className="mt-8">
      {stored && prayers ? (
        <>
          <h2 className="text-heading">{texts.heading}</h2>
          <p className="mt-1 font-semibold">{texts.from} <time dateTime={stored.day}>{formatDate(stored.day, { locale: locale === 'ur' ? 'ur-PK' : 'en-PK' })}</time></p>
          {isOld ? <p className="mt-1">{texts.old}{stored.sun && prayers.maghrib ? ` ${texts.maghribToday}` : ''}</p> : null}
          <dl className="mt-4 border-t-[3px] border-line-strong">
            {(Object.keys(names) as PrayerKey[]).filter((key) => prayers[key]).map((key) => (
              <div key={key} className="flex justify-between border-b border-line py-3">
                <dt className="font-semibold">{names[key]}</dt>
                <dd className="font-semibold tabular-nums"><bdi dir="ltr">{formatPrayerTime(prayers[key], locale)}</bdi></dd>
              </div>
            ))}
          </dl>
        </>
      ) : <p>{texts.none}</p>}
      <button type="button" onClick={() => window.location.reload()} className={`${buttonStyle('primary', 'lg')} mt-6`}>{texts.retry}</button>
    </section>
  );
}
