import { getTranslations } from 'next-intl/server';
import type { Locale } from '@/i18n/config';

/** Marks text that is only an example. Production never shows such text. */
export async function SampleText({ locale, kind = 'sampleText' }: { locale: Locale; kind?: 'sampleText' | 'sampleTextAndPicture' | 'sampleAccounts' }) {
  const t = await getTranslations({ locale, namespace: 'home' });
  return <p className="mt-6 w-fit border-s-[3px] border-current ps-3 text-sm">{t(kind)}</p>;
}
