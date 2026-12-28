import { apiError, json } from '@/lib/api';
import { getSiteSettings } from '@/features/public-site/server/public-data';
import { isRecordsPage, readFilters } from '@/features/records-pages/filters';
import { loadRecordsPage } from '@/features/records-pages/server/load-page';

/** The records behind the PDF button of a public page. */
export async function GET(request: Request, { params }: { params: Promise<{ page: string }> }) {
  const { page } = await params;
  if (!isRecordsPage(page)) return apiError('Unknown page', 404);

  const [data, settings] = await Promise.all([loadRecordsPage(page, 'en', readFilters(page, new URL(request.url).searchParams)), getSiteSettings()]);
  if (!data) return apiError('The records cannot be loaded right now.', 503);
  if (!data.report) return apiError('This page has no report', 404);

  const { title, ...report } = data.report;
  const { paperSize, paperWidth, paperHeight } = settings;
  return json({ ...report, siteTitle: settings.masjidName, reportTitle: title, paperSettings: { paperSize, paperWidth, paperHeight } });
}
