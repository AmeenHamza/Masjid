import { getTranslations } from 'next-intl/server';
import { isSamplePicture } from '@/features/content/written-words';
import type { Locale } from '@/i18n/config';

/** Says so while any of these pictures is only an example. */
export async function SampleNote({ pictures, locale }: { pictures: Array<string | undefined>; locale: Locale }) {
  if (!pictures.some(isSamplePicture)) return null;
  const t = await getTranslations({ locale, namespace: 'home' });
  return <p className="mt-4 text-sm text-soft">{t('samplePictures')}</p>;
}
