import { getTranslations } from 'next-intl/server';
import type { Locale } from '@/i18n/config';

/** Shown instead of records or totals that cannot be read. */
export async function UnavailableNotice({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'unavailable' });
  return (
    <div role="status" className="rounded-panel border border-warn/30 bg-warn-tint p-6 text-warn 500/30 500/10 100">
      <p className="text-subheading">{t('title')}</p>
      <p className="mt-2 leading-7">{t('records')}</p>
    </div>
  );
}
