import 'server-only';
import { getTranslations } from 'next-intl/server';
import { isUrdu } from '@/features/content/written-words';
import { getSiteSettings } from '@/features/public-site/server/public-data';
import type { Locale } from '@/i18n/config';

/** On Urdu pages the Urdu name and address of the settings. Until they are filled in, those of the translation file, never the English ones. */
export async function getSiteIdentity(locale: Locale) {
  const [settings, t] = await Promise.all([getSiteSettings(), getTranslations({ locale, namespace: 'common' })]);
  const choose = (typed: string, typedUrdu: string | undefined, known: string) => (locale === 'ur' ? typedUrdu?.trim() || (isUrdu(typed) ? typed : known) : typed);
  return {
    name: choose(settings.masjidName, settings.masjidNameUr, t('masjidName')),
    address: choose(settings.address, settings.addressUr, t('address')),
    phone: settings.phone,
    email: settings.email
  };
}

export type SiteIdentity = Awaited<ReturnType<typeof getSiteIdentity>>;
