import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { OfflinePrayers } from '@/features/pwa/components/offline-prayers';
import { readLocale } from '@/i18n/config';

export const dynamic = 'force-static';
export const metadata: Metadata = { robots: { index: false } };

/** Kept in the visitor's browser and shown when there is no connection. */
export default async function OfflinePage({ params }: { params: Promise<{ locale: string }> }) {
  const locale = readLocale((await params).locale);
  setRequestLocale(locale);
  const [t, prayers] = await Promise.all([getTranslations({ locale, namespace: 'app' }), getTranslations({ locale, namespace: 'prayers' })]);

  return (
    <main className="gutter mx-auto min-h-screen max-w-2xl py-12">
      <h1 className="text-title">{t('offlineTitle')}</h1>
      <p className="mt-2">{t('offlineText')}</p>
      <OfflinePrayers
        locale={locale}
        names={{ fajr: prayers('fajr'), zohar: prayers('zohar'), asr: prayers('asr'), maghrib: prayers('maghrib'), isha: prayers('isha'), juma: prayers('juma') }}
        texts={{ heading: t('lastPrayerTimes'), from: t('timesFrom'), old: t('timesOld'), maghribToday: t('maghribToday'), none: t('noTimes'), retry: t('retry') }}
      />
    </main>
  );
}
