import { setRequestLocale } from 'next-intl/server';
import { HomePage } from '@/features/home/components/home-page';
import { buildHomeMetadata } from '@/features/public-site/seo';
import { readLocale } from '@/i18n/config';

export const dynamic = 'force-static';
export const revalidate = 300;

type Props = { params: Promise<{ locale: string }> };

export const generateMetadata = async ({ params }: Props) => buildHomeMetadata(readLocale((await params).locale));

export default async function Page({ params }: Props) {
  const locale = readLocale((await params).locale);
  setRequestLocale(locale);
  return <HomePage locale={locale} />;
}
