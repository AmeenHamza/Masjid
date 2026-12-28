import { json } from '@/lib/api';
import { getGallery, getHeroSlides, getProjects, getSiteSettings, getSummaryMetrics, getTodayPrayerTimes } from '@/features/public-site/server/public-data';

export async function GET() {
  const [settings, slides, prayers, metrics, projects, gallery] = await Promise.all([
    getSiteSettings(),
    getHeroSlides(),
    getTodayPrayerTimes(),
    getSummaryMetrics(),
    getProjects(),
    getGallery()
  ]);

  // Null means unavailable; it is never replaced by example figures.
  const ok = Boolean(slides && metrics && projects && gallery);
  return json({ ok, settings, slides, prayers, metrics, projects, gallery }, { status: ok ? 200 : 503 });
}
