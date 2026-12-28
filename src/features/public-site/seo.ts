import 'server-only';
import { getTranslations } from 'next-intl/server';
import type { Metadata } from 'next';
import type { PublicPage } from '@/features/visibility/public-parts';
import type { Locale } from '@/i18n/config';
import { getSiteIdentity } from '@/features/public-site/server/site-identity';

const openGraph = (locale: Locale, title: string, description: string, path: string, siteName: string): Metadata => ({
  title,
  description,
  alternates: { canonical: locale === 'ur' ? `/ur${path === '/' ? '' : path}` : path, languages: { en: path, ur: `/ur${path === '/' ? '' : path}` } },
  openGraph: { title, description, url: path, siteName, locale, type: 'website' }
});

export async function buildPageMetadata(page: PublicPage, locale: Locale): Promise<Metadata> {
  const [t, { name }] = await Promise.all([getTranslations({ locale, namespace: 'pages' }), getSiteIdentity(locale)]);
  return openGraph(locale, `${t(`${page}.title`)} | ${name}`, t(`${page}.subtitle`), `/${page}`, name);
}

export async function buildHomeMetadata(locale: Locale): Promise<Metadata> {
  const { name, address } = await getSiteIdentity(locale);
  return openGraph(locale, name, address, '/', name);
}
