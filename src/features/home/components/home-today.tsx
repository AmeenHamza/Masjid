import { getTranslations } from 'next-intl/server';
import { ClampedText } from '@/features/content/components/clamped-text';
import { TypedText } from '@/features/content/components/typed-text';
import { readScript } from '@/features/content/written-words';
import type { ReactNode } from 'react';
import type { ShownAnnouncement } from '@/features/announcements/announcement';
import { JumaDrawing, SunriseDrawing } from '@/features/home/components/drawings';
import { HomeBand } from '@/features/home/components/home-band';
import type { Band } from '@/features/home/plan-sections';
import { formatPrayerTime } from '@/features/prayer-times/prayer-activity';
import type { Locale } from '@/i18n/config';
import { formatLongDate, getHijriDate, getTodayKey, RAMADAN, type HijriCorrection } from '@/lib/calculations';

type Props = { band: Band; locale: Locale; hijri: HijriCorrection | null; sunrise?: string | null; juma?: string; /** Shown as iftar in Ramadan. */ maghrib?: string; announcement?: ShownAnnouncement };

/** Today's date in both calendars, sunrise, Juma and the newest announcement. */
export async function HomeToday({ band, locale, hijri, sunrise, juma, maghrib, announcement }: Props) {
  const [t, tHijri] = await Promise.all([getTranslations({ locale, namespace: 'home' }), getTranslations({ locale, namespace: 'hijri' })]);
  const today = getTodayKey();
  const { day, month, year } = getHijriDate(today, hijri);

  const times = { sunrise, juma, iftar: month === RAMADAN ? maghrib : '', locale };

  return (
    <HomeBand band={band} isNear>
      <div className={`grid gap-x-16 gap-y-12 ${announcement ? 'lg:grid-cols-[3fr_2fr]' : 'lg:grid-cols-[3fr_2fr] lg:items-end'}`}>
        <div>
          <h2 className="text-lg font-medium text-brand">{t('today')}</h2>
          <p className="reveal mt-1 text-display font-light tracking-[-0.03em] rtl:tracking-normal"><span className="block rtl:leading-[1.7]">{day} {tHijri(`months.${month}`)}</span> <span className="block text-title font-light tracking-normal text-soft">{tHijri('year', { year: String(year) })}</span></p>
          <p className="mt-3 text-lg">{formatLongDate(today, locale)}</p>
          {announcement ? <TodayTimes {...times} className="mt-10" /> : null}
        </div>
        {announcement ? <Newest announcement={announcement} heading={t('newest')} hangs={!band.hasRoomBelow} /> : <TodayTimes {...times} />}
      </div>
    </HomeBand>
  );
}

async function TodayTimes({ sunrise, juma, iftar, locale, className = '' }: { sunrise?: string | null; juma?: string; iftar?: string; locale: Locale; className?: string }) {
  const t = await getTranslations({ locale, namespace: 'home' });
  if (!sunrise && !juma && !iftar) return null;
  return (
    <div className={`flex flex-wrap gap-x-14 gap-y-6 ${className}`}>
      {sunrise ? <TodayTime drawing={<SunriseDrawing />} name={t('sunrise')} time={formatPrayerTime(sunrise, locale)} /> : null}
      {iftar ? <TodayTime drawing={<SunriseDrawing />} name={t('iftar')} time={formatPrayerTime(iftar, locale)} /> : null}
      {juma ? <TodayTime drawing={<JumaDrawing />} name={t('juma')} time={formatPrayerTime(juma, locale)} /> : null}
    </div>
  );
}

const TodayTime = ({ drawing, name, time }: { drawing: ReactNode; name: string; time: string }) => (
  <div className="flex items-center gap-4">
    <span className="text-brand">{drawing}</span>
    <dl>
      <dt className="text-soft">{name}</dt>
      <dd className="text-heading leading-none"><bdi dir="ltr" lang="en" className="whitespace-nowrap font-medium tabular-nums">{time}</bdi></dd>
    </dl>
  </div>
);

/** A notice on the wall. It hangs whole over the edge of the section, unless a picture of the next one reaches up to there. */
function Newest({ announcement: { title, text, amount, button }, heading, hangs }: { announcement: ShownAnnouncement; heading: string; hangs: boolean }) {
  return (
    <div className={`reveal relative z-10 self-end text-brand-deep lg:mt-10 dark:text-brand-tint ${hangs ? 'lg:-mb-40' : ''}`}>
      <div aria-hidden="true" className="carved-edge" />
      <div className="bg-current">
        <div className="px-6 pb-8 pt-7 text-on-brand md:px-9 dark:text-ink">
          <h3 className="text-sm">{heading}</h3>
          <TypedText className="mt-2 text-heading font-medium">{title}</TypedText>
          {amount ? <p className="mt-2 text-subheading font-semibold tabular-nums">{amount}</p> : null}
          {text ? <div className="mt-3"><ClampedText className="line-clamp-6">{text}</ClampedText></div> : null}
          {button ? <a href={button.href} className="mt-3 inline-flex min-h-11 items-center font-semibold underline underline-offset-4" {...readScript(button.label)}>{button.label}</a> : null}
        </div>
      </div>
    </div>
  );
}
