import { getTranslations } from 'next-intl/server';
import { Words } from '@/features/content/components/words';
import { Notice } from '@/components/ui/feedback';
import { HomeBand } from '@/features/home/components/home-band';
import type { Band } from '@/features/home/plan-sections';
import { PRAYER_ORDER, type PrayerKey, type RoleTodayStatus } from '@/features/staff/attendance';
import type { DueTimes } from '@/features/staff/prayer-due';
import { AttendanceArcade } from '@/features/staff/components/attendance-arcade';
import { AttendanceDetails } from '@/features/staff/components/attendance-details';
import type { AttendanceTexts } from '@/features/staff/components/attendance-month';
import type { Locale } from '@/i18n/config';

/** Who leads and serves the masjid today, as a board with one row for each. Null means the records cannot be read. */
export async function StaffAttendanceSection({ band, staff, due, locale }: { band: Band; staff: RoleTodayStatus[] | null; due: DueTimes; locale: Locale }) {
  const [t, tPrayers, tPages] = await Promise.all([
    getTranslations({ locale, namespace: 'staffAttendance' }),
    getTranslations({ locale, namespace: 'prayers' }),
    getTranslations({ locale, namespace: 'recordsPage' })
  ]);
  const texts: AttendanceTexts = {
    details: t('details'),
    present: t('present'),
    absent: t('absent'),
    notMarked: t('notMarked'),
    later: t('later'),
    month: t('month'),
    year: t('year'),
    totals: t('totals'),
    none: t('none'),
    loading: t('loading'),
    recordsUnavailable: t('recordsUnavailable'),
    print: t('print'),
    download: tPages('download'),
    close: t('close'),
    reportFailed: tPages('downloadFailed'),
    prayers: Object.fromEntries(PRAYER_ORDER.map((prayer) => [prayer, tPrayers(prayer)])) as Record<PrayerKey, string>
  };

  const words = { Present: texts.present, Absent: texts.absent, NotMarked: texts.notMarked, Later: texts.later };

  return (
    <HomeBand band={band}>
      <div className="grid gap-x-20 gap-y-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]">
        <h2 className="text-heading lg:order-last lg:pt-6">{t('heading')}</h2>
        {!staff ? <Notice tone="warn" role="status">{t('unavailable')}</Notice> : (
          <ul className="divide-y divide-line-strong/40">
            {staff.map((member) => (
              <li key={member.role} className="grid items-center gap-x-10 gap-y-4 py-7 first:pt-0 sm:grid-cols-[minmax(0,1fr)_auto]">
                <div>
                  <p className="text-soft">{t(`roles.${member.role}`)}</p>
                  <h3 className="text-heading"><Words>{member.staffName}</Words></h3>
                  <AttendanceDetails role={member.role} heading={`${t(`roles.${member.role}`)} — ${member.staffName}`} locale={locale} texts={texts} />
                </div>
                <AttendanceArcade prayers={member.prayers} dateKey={member.dateKey} due={due} renderedAt={Date.now()} names={texts.prayers} words={words} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </HomeBand>
  );
}
