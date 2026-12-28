import 'server-only';
import { setRequestLocale } from 'next-intl/server';
import { buildPageMetadata } from '@/features/public-site/seo';
import { RecordsPageView } from '@/features/records-pages/components/records-page-view';
import type { RecordsPageKey } from '@/features/records-pages/filters';
import { readLocale } from '@/i18n/config';

type Props = { params: Promise<{ locale: string }> };

/** The stored version of a records page, without any filter chosen. */
export function recordsRoute(page: RecordsPageKey) {
  return {
    generateMetadata: async ({ params }: Props) => buildPageMetadata(page, readLocale((await params).locale)),
    Page: async function StoredRecordsPage({ params }: Props) {
      const locale = readLocale((await params).locale);
      setRequestLocale(locale);
      return <RecordsPageView page={page} locale={locale} />;
    }
  };
}
