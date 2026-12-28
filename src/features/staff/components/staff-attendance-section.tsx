import { getTranslations } from 'next-intl/server';
import { Notice } from '@/components/ui/feedback';
import { PRAYER_ORDER, type PrayerKey } from '@/features/staff/attendance';
import { AttendanceDetails } from '@/features/staff/components/attendance-details';
import { AttendanceMarks } from '@/features/staff/components/attendance-marks';
import type { AttendanceTexts } from '@/features/staff/components/attendance-month';
import { getPublicStaffAttendance } from '@/features/staff/server/public-attendance';
import { writtenIn } from '@/features/content/written-words';
import type { Locale } from '@/i18n/config';

export async function StaffAttendanceSection({ locale }: { locale: Locale }) {
  const [roles, t, tPrayers, tPages] = await Promise.all([
    getPublicStaffAttendance(),
    getTranslations({ locale, namespace: 'staffAttendance' }),
    getTranslations({ locale, namespace: 'prayers' }),
    getTranslations({ locale, namespace: 'recordsPage' })
  ]);
  const assigned = roles?.filter((role) => role.staffName);
  if (assigned && !assigned.length) return null;

  const texts: AttendanceTexts = {
    details: t('details'),
    present: t('present'),
    absent: t('absent'),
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

  return (
    <section className="gutter py-16 md:py-[5.5rem]">
      <h2 className="mb-8 text-heading">{t('heading')}</h2>
      {!assigned ? <Notice tone="warn" role="status">{t('unavailable')}</Notice> : (
        <ul className="slabs">
          {assigned.map((role) => (
            <li key={role.role} className="p-6">
              <h3 {...writtenIn(role.staffName)} className="text-subheading">{role.staffName}</h3>
              <p className="mb-4 text-sm text-soft">{t(`roles.${role.role}`)}</p>
              <AttendanceMarks prayers={role.prayers} names={texts.prayers} present={texts.present} absent={texts.absent} />
              <AttendanceDetails role={role.role} heading={`${t(`roles.${role.role}`)} — ${role.staffName}`} locale={locale} texts={texts} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
