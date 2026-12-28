import { getTranslations } from 'next-intl/server';
import type { Locale } from '@/i18n/config';

/** Shown instead of records or totals that cannot be read. */
export async function UnavailableNotice({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'unavailable' });
  return (
    <div role="status" className="border-t-[3px] border-warn bg-warn-tint p-6 text-warn">
      <p className="text-subheading">{t('title')}</p>
      <p className="mt-2">{t('records')}</p>
    </div>
  );
}
