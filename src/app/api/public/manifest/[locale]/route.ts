import { getSiteIdentity } from '@/features/public-site/server/site-identity';
import { readLocale } from '@/i18n/config';
import { getTranslations } from 'next-intl/server';

/** What a phone needs to know to install the site as an app, in the language of the page. */
export async function GET(_request: Request, { params }: { params: Promise<{ locale: string }> }) {
  const locale = readLocale((await params).locale);
  const [{ name }, t] = await Promise.all([getSiteIdentity(locale), getTranslations({ locale, namespace: 'app' })]);
  const icon = (file: string, size: number, purpose: string) => ({ src: `/icons/${file}`, sizes: `${size}x${size}`, type: 'image/png', purpose });

  return Response.json(
    {
      id: '/',
      name,
      short_name: t('shortName'),
      description: t('description'),
      lang: locale,
      dir: locale === 'ur' ? 'rtl' : 'ltr',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      background_color: '#E7EDEF',
      theme_color: '#0E5A45',
      icons: [icon('icon-192.png', 192, 'any'), icon('icon-512.png', 512, 'any'), icon('maskable-512.png', 512, 'maskable')]
    },
    { headers: { 'content-type': 'application/manifest+json', 'cache-control': 'public, max-age=3600' } }
  );
}
