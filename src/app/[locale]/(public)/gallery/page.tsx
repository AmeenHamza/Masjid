import { getTranslations, setRequestLocale } from 'next-intl/server';
import { MasonryGallery } from '@/features/content/components/masonry-gallery';
import { PublicFrame } from '@/features/public-site/components/public-frame';
import { UnavailableNotice } from '@/features/public-site/components/unavailable';
import { buildPageMetadata } from '@/features/public-site/seo';
import { getGallery } from '@/features/public-site/server/public-data';
import { loadPublicPage } from '@/features/visibility/server/visibility';
import { readLocale } from '@/i18n/config';

export const dynamic = 'force-static';
export const revalidate = 300;

type Props = { params: Promise<{ locale: string }> };

export const generateMetadata = async ({ params }: Props) => buildPageMetadata('gallery', readLocale((await params).locale));

export default async function GalleryPage({ params }: Props) {
  const locale = readLocale((await params).locale);
  setRequestLocale(locale);
  const [gallery, t, tUnavailable] = await Promise.all([loadPublicPage('gallery', getGallery), getTranslations({ locale, namespace: 'pages' }), getTranslations({ locale, namespace: 'unavailable' })]);

  return (
    <PublicFrame locale={locale}>
      <h1 className="text-4xl font-black">{t('gallery.title')}</h1>
      <p className="mb-8 mt-2 text-slate-600 dark:text-slate-400">{t('gallery.subtitle')}</p>
      {gallery ? <MasonryGallery items={gallery} emptyLabel={tUnavailable('noImages')} /> : <UnavailableNotice locale={locale} />}
    </PublicFrame>
  );
}
