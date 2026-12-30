import { notFound } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';
import { buildPageMetadata } from '@/features/public-site/seo';
import { RecordsPageView } from '@/features/records-pages/components/records-page-view';
import { isRecordsPage, readFilters } from '@/features/records-pages/filters';
import { readLocale } from '@/i18n/config';

// Put together on request, because there is no end to the possible filters. The records themselves are cached.
export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ locale: string; page: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props) {
  const { locale, page } = await params;
  return isRecordsPage(page) ? buildPageMetadata(page, readLocale(locale)) : {};
}

export default async function FilteredRecordsPage({ params, searchParams }: Props) {
  const { page, ...rest } = await params;
  const locale = readLocale(rest.locale);
  setRequestLocale(locale);
  if (!isRecordsPage(page)) notFound();
  return <RecordsPageView page={page} locale={locale} filters={readFilters(page, await searchParams)} />;
}
