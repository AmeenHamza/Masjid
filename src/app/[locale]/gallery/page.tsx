export const dynamic = 'force-dynamic';

import { getGallery, getSiteSettings } from '@/features/public-site/server/public-data';
import { SiteHeader } from '@/features/public-site/components/site-header';
import { SiteFooter } from '@/features/public-site/components/site-footer';
import { MasonryGallery } from '@/features/content/components/masonry-gallery';
import { loadPublicPage } from '@/features/visibility/server/visibility';
import { UnavailablePage } from '@/features/public-site/components/unavailable';
import { getTranslations } from 'next-intl/server';
import { AutoRefresh } from '@/features/public-site/components/auto-refresh';

export default async function GalleryPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const resolvedLocale = locale as 'en' | 'ur';
  const [settings, gallery, t] = await Promise.all([getSiteSettings(), loadPublicPage('gallery', getGallery), getTranslations({ locale: resolvedLocale, namespace: 'pages' })]);
  if (!gallery) return <UnavailablePage locale={resolvedLocale} title={t('gallery.title')} settings={settings} />;

  return (
    <main>
      <AutoRefresh />
      <SiteHeader phone={settings.phone} masjidName={settings.masjidName} />
      <section className="mx-auto max-w-7xl px-4 py-10 lg:px-6">
        <h1 className="text-4xl font-black">{t('gallery.title')}</h1>
        <p className="mt-2 text-slate-600 dark:text-slate-400">{t('gallery.subtitle')}</p>
        <div className="mt-8">
          <MasonryGallery items={gallery} emptyLabel={(await getTranslations({ locale: resolvedLocale, namespace: 'unavailable' }))('noImages')} />
        </div>
      </section>
      <SiteFooter address={settings.address} phone={settings.phone} email={settings.email} />
    </main>
  );
}
