import 'server-only';
import { getGallery, getHeroSlides, getProjects, getSummaryMetrics, getTodayPrayerTimes } from '@/features/public-site/server/public-data';
import type { PublicPart } from '@/features/visibility/public-parts';
import { getHiddenParts } from '@/features/visibility/server/visibility';

/** Null for a part that cannot be read. `shows` says which parts visitors may see. */
export async function getHomeData() {
  const hidden = await getHiddenParts();
  const shows = (...parts: PublicPart[]) => !parts.some((part) => hidden?.includes(part));
  // Until it is known what is hidden, nothing that could be is read.
  const load = <T,>(shown: boolean, loader: () => Promise<T | null>) => (hidden && shown ? loader() : null);

  const [prayers, metrics, projects, gallery, heroSlides] = await Promise.all([
    getTodayPrayerTimes(),
    load(true, getSummaryMetrics),
    load(shows('projects'), getProjects),
    load(shows('gallery'), getGallery),
    load(shows('home-pictures'), getHeroSlides)
  ]);
  return { isKnown: Boolean(hidden), hidden: hidden ?? [], shows, prayers, metrics, projects, gallery, heroSlides };
}

export type HomeData = Awaited<ReturnType<typeof getHomeData>>;
