import 'server-only';
import { getTranslations } from 'next-intl/server';
import { fallbackSettings, getSiteSettings } from '@/features/public-site/server/public-data';
import type { Locale } from '@/i18n/config';

/** Settings hold one name and address. In Urdu the known ones are translated; anything else is shown as it was typed. */
export async function getSiteIdentity(locale: Locale) {
  const [settings, t] = await Promise.all([getSiteSettings(), getTranslations({ locale, namespace: 'common' })]);
  const translate = (typed: string, known: string, translated: string) => (locale === 'ur' && typed.trim() === known ? translated : typed);
  return {
    name: translate(settings.masjidName, fallbackSettings.masjidName, t('masjidName')),
    address: translate(settings.address, fallbackSettings.address, t('address')),
    phone: settings.phone,
    email: settings.email
  };
}

export type SiteIdentity = Awaited<ReturnType<typeof getSiteIdentity>>;
