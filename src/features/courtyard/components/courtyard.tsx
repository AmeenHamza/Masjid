import { getTranslations } from 'next-intl/server';
import { CourtyardPicture, FloorPicture, SkyPicture } from '@/features/courtyard/components/courtyard-picture';
import { PrayerChoice, type PrayerSlab } from '@/features/courtyard/components/prayer-choice';
import { NextWord, PrayerCountdown } from '@/features/courtyard/components/prayer-countdown';
import { PrayerProvider } from '@/features/courtyard/components/prayer-provider';
import { buildSkyScript, planSky } from '@/features/courtyard/sky';
import { NotificationButton } from '@/features/notifications/components/notification-button';
import { formatPrayerTimeParts } from '@/features/prayer-times/prayer-activity';
import { buildMomentScript, getPrayerSlots, PRAYERS } from '@/features/prayer-times/prayer-moment';
import { getSunToday } from '@/features/prayer-times/server/sun-times';
import { UrduWord } from '@/features/public-site/components/urdu-word';
import type { PublicPrayerTimes } from '@/features/public-site/server/public-data';
import type { Locale } from '@/i18n/config';
import { getTodayKey } from '@/lib/calculations';

type Props = { locale: Locale; name: string; address: string; /** Absent when the times are hidden from visitors. */ prayers?: PublicPrayerTimes };

/** The top of the Home page: the courtyard in the light of the present time of day, and the next prayer as the largest thing on it. */
export async function Courtyard({ locale, name, address, prayers }: Props) {
  const [t, names, unavailable, sun] = await Promise.all([
    getTranslations({ locale, namespace: 'courtyard' }),
    getTranslations({ locale, namespace: 'prayers' }),
    getTranslations({ locale, namespace: 'unavailable' }),
    getSunToday()
  ]);
  const isUrdu = locale === 'ur';
  const slots = prayers ? getPrayerSlots(prayers) : {};
  const day = getTodayKey();
  const sky = planSky(slots, sun);
  const hasTimes = Object.keys(slots).length > 0;

  const slabs: PrayerSlab[] = PRAYERS.map((key) => {
    const { time, period } = formatPrayerTimeParts(prayers?.[key]);
    return { key, name: names(key), time: time ? `${time} ${period}` : null, word: isUrdu ? null : <UrduWord word={key} /> };
  });

  const countdown = { next: t('next'), chosen: t('chosen'), startsIn: t('startsIn'), back: t('back') };
  const words = (
    <div className={`gutter sky-text relative text-scene ${isUrdu ? 'pb-14 pt-32 text-center' : 'pt-28'}`}>
      <h1 className={hasTimes ? 'sr-only' : 'max-w-4xl text-title'}>{name}</h1>
      {hasTimes ? (
        <>
          {isUrdu ? null : <PrayerCountdown texts={countdown} />}
          {slabs.filter((slab) => slab.time).map((slab) => (
            <p key={slab.key} data-large={slab.key} className={isUrdu ? 'text-title font-semibold' : 'text-display font-light tracking-[-0.03em]'}>
              {isUrdu ? <NextWord next={t('next')} /> : null} {slab.name} <bdi dir="ltr" lang="en" className={`whitespace-nowrap font-semibold ${isUrdu ? 'block text-display leading-[1.15]' : ''}`}>{slab.time}</bdi>
            </p>
          ))}
          {isUrdu ? <PrayerCountdown texts={countdown} isBelow /> : null}
          <NotificationButton locale={locale} className="mt-6 min-h-12" />
        </>
      ) : <p className="mt-3 max-w-prose text-lg">{prayers ? unavailable('prayerTimes') : address}</p>}
    </div>
  );
  const choice = prayers ? <PrayerChoice slabs={slabs} label={t('times')} missing={unavailable('short')} isUrdu={isUrdu} /> : null;
  const note = hasTimes && Object.keys(slots).length < PRAYERS.length ? <p className="gutter relative bg-warn-tint py-3 text-warn">{unavailable('prayerTimes')}</p> : null;

  return (
    <PrayerProvider slots={slots} prayers={prayers} sky={sky} day={day} sun={sun.rule}>
      <script dangerouslySetInnerHTML={{ __html: `${buildMomentScript(slots)};${buildSkyScript(sky)}` }} />
      {isUrdu ? (
        <section className="overflow-hidden">
          <div className="relative min-h-[22rem] pb-6">
            <SkyPicture />
            {words}
          </div>
          <div className="relative -mt-[25px]">
            <div aria-hidden="true" className="carved-edge sky-text text-wall" />
            <div className="sky-text bg-wall pt-10">{choice}</div>
            <FloorPicture />
          </div>
        </section>
      ) : (
        <section className="relative flex min-h-[max(47.5rem,50vw)] flex-col overflow-hidden sky-floor">
          <CourtyardPicture />
          {words}
          {choice}
        </section>
      )}
      {note}
    </PrayerProvider>
  );
}
