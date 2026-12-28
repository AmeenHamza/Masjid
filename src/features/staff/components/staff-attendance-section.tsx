import { getTranslations } from 'next-intl/server';
import { AttendanceDetails } from '@/features/staff/components/attendance-details';
import { getPublicStaffAttendance } from '@/features/staff/server/public-attendance';
import { PRAYER_ORDER } from '@/features/staff/server/staff-attendance';
import type { Locale } from '@/i18n/config';

export async function StaffAttendanceSection({ locale }: { locale: Locale }) {
  const [roles, t, tPrayers] = await Promise.all([
    getPublicStaffAttendance(),
    getTranslations({ locale, namespace: 'staffAttendance' }),
    getTranslations({ locale, namespace: 'prayers' })
  ]);
  const assigned = roles?.filter((role) => role.staffName);
  if (assigned && !assigned.length) return null;

  return (
    <section className="mx-auto max-w-7xl px-4 py-6 lg:px-6">
      <h2 className="mb-4 text-2xl font-black">{t('heading')}</h2>
      {!assigned ? <p role="status" className="rounded-2xl border border-amber-300 bg-amber-50 p-6 text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">{t('unavailable')}</p> : (
        <ul className="grid gap-4 md:grid-cols-3">
          {assigned.map((role) => (
            <li key={role.role} className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-slate-950/70">
              <h3 className="font-black">{role.staffName}</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">{t(`roles.${role.role}`)}</p>
              <dl className="mt-4 grid grid-cols-5 gap-1 text-center text-sm">
                {PRAYER_ORDER.map((prayer) => {
                  const isPresent = role.prayers[prayer] === 'Present';
                  return (
                    <div key={prayer}>
                      <dt>{tPrayers(prayer)}</dt>
                      <dd className={`font-bold ${isPresent ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-700 dark:text-rose-300'}`}>
                        <span aria-hidden="true">{isPresent ? '✓' : '✕'}</span>
                        <span className="sr-only">{t(isPresent ? 'present' : 'absent')}</span>
                      </dd>
                    </div>
                  );
                })}
              </dl>
              <AttendanceDetails role={role.role} staffName={role.staffName} locale={locale} label={t('details')} unavailable={t('recordsUnavailable')} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
