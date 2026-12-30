import { json } from '@/lib/api';
import { getGallery, getHeroSlides, getProjects, getSiteSettings, getSummaryMetrics, getTodayPrayerTimes, type SummaryMetricsData } from '@/features/public-site/server/public-data';
import type { PublicPart } from '@/features/visibility/public-parts';
import { getHiddenParts } from '@/features/visibility/server/visibility';

/** The figures that belong to each page a super admin can hide. */
const PAGE_FIGURES: Partial<Record<PublicPart, Array<keyof SummaryMetricsData>>> = {
  income: ['totalIncome', 'otherIncome'],
  expense: ['yearlyExpense'],
  donations: ['totalDonation'],
  fitrah: ['totalFitrah'],
  projects: ['activeProjects'],
  shop: ['totalShopRentReceived', 'monthlyShopIncome', 'totalShopBalance', 'vacatedShopBalance', 'shopsWithoutEntry', 'shopPeriod']
};

export async function GET() {
  const hidden = await getHiddenParts();
  const load = <T>(part: PublicPart, loader: () => Promise<T | null>) => (hidden && !hidden.includes(part) ? loader() : null);
  const [settings, slides, prayers, allMetrics, projects, gallery] = await Promise.all([
    getSiteSettings(),
    load('home-pictures', getHeroSlides),
    getTodayPrayerTimes(),
    hidden ? getSummaryMetrics() : null,
    load('projects', getProjects),
    load('gallery', getGallery)
  ]);

  const hiddenFigures = new Set<string>((hidden ?? []).flatMap((part) => PAGE_FIGURES[part] ?? []));
  const metrics = allMetrics && Object.fromEntries(Object.entries(allMetrics).filter(([figure]) => !hiddenFigures.has(figure)));

  // Null means unavailable or hidden; it is never replaced by example figures.
  const isMissing = (part: PublicPart, value: unknown) => !value && !hidden?.includes(part);
  const ok = Boolean(hidden && metrics) && !isMissing('home-pictures', slides) && !isMissing('projects', projects) && !isMissing('gallery', gallery);
  return json({ ok, settings, slides, prayers, metrics, projects, gallery }, { status: ok ? 200 : 503 });
}
