import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PictureGallery } from '@/features/content/components/picture-gallery';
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
  const [gallery, t] = await Promise.all([loadPublicPage('gallery', getGallery), getTranslations({ locale, namespace: 'pages' })]);

  return (
    <PublicFrame locale={locale} title={t('gallery.title')} subtitle={t('gallery.subtitle')}>
      {gallery ? <PictureGallery items={gallery} locale={locale} /> : <UnavailableNotice locale={locale} />}
    </PublicFrame>
  );
}
