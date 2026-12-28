import { getTranslations } from 'next-intl/server';
import type { Locale } from '@/i18n/config';

/** Shown instead of records or totals that cannot be read. */
export async function UnavailableNotice({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'unavailable' });
  return (
    <div role="status" className="rounded-2xl border border-amber-300 bg-amber-50 p-6 text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
      <p className="text-lg font-black">{t('title')}</p>
      <p className="mt-2 leading-7">{t('records')}</p>
    </div>
  );
}
