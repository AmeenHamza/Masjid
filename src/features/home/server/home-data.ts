import 'server-only';
import { getAnnouncements } from '@/features/announcements/server/public-announcements';
import { readHijriCorrection } from '@/features/home-content/read-text';
import { chooseContent, getHomeContent } from '@/features/home-content/server/public-content';
import { ACCOUNT_PAGES } from '@/features/home/plan-sections';
import { getSunToday } from '@/features/prayer-times/server/sun-times';
import { getGallery, getHeroSlides, getProjects, getSummaryMetrics, getTodayPrayerTimes } from '@/features/public-site/server/public-data';
import { getPublicStaffAttendance } from '@/features/staff/server/public-attendance';
import { completeOrder, type MovableSection, type PublicPart } from '@/features/visibility/public-parts';
import { getSiteLayout } from '@/features/visibility/server/visibility';
import type { Locale } from '@/i18n/config';

/** Null for a part that cannot be read. `shows` says which parts visitors may see. */
export async function getHomeData(locale: Locale) {
  const layout = await getSiteLayout();
  const shows = (...parts: PublicPart[]) => !parts.some((part) => layout?.hidden.includes(part));
  // Until it is known what is hidden, nothing that could be is read.
  const load = <T,>(shown: boolean, loader: () => Promise<T | null>) => (layout && shown ? loader() : null);

  const [prayers, sun, content, announcements, metrics, projects, gallery, heroSlides, roles] = await Promise.all([
    getTodayPrayerTimes(),
    getSunToday(),
    load(true, getHomeContent),
    load(shows('home-today'), () => getAnnouncements(locale)),
    load(true, getSummaryMetrics),
    load(shows('projects'), getProjects),
    load(shows('gallery'), getGallery),
    load(shows('home-pictures'), getHeroSlides),
    load(shows('home-staff'), getPublicStaffAttendance)
  ]);
  return {
    isKnown: Boolean(layout),
    order: layout?.homeOrder ?? completeOrder(),
    shows, prayers, sun, metrics, projects, gallery, heroSlides,
    announcement: announcements?.[0],
    staff: roles && roles.filter((role) => role.staffName),
    hijri: readHijriCorrection(content?.['islamic-date']),
    mapUrl: String(content?.visit?.mapUrl ?? ''),
    madrasa: chooseContent(content, 'madrasa'),
    history: chooseContent(content, 'history'),
    services: chooseContent(content, 'services'),
    donate: chooseContent(content, 'donate')
  };
}

export type HomeData = Awaited<ReturnType<typeof getHomeData>>;

/** The sections that have something to show, in their order. Records that cannot be read count: their section says so. */
export function listShownSections(data: HomeData): MovableSection[] {
  const { shows, isKnown } = data;
  const hasRecords = (records: unknown[] | null) => !records || records.length > 0;
  const isShown: Record<MovableSection, boolean> = {
    'home-today': isKnown,
    'home-staff': isKnown && hasRecords(data.staff),
    'home-totals': ACCOUNT_PAGES.some((page) => shows(page)),
    'home-madrasa': Boolean(data.madrasa),
    'home-projects': shows('projects') && hasRecords(data.projects),
    'home-donate': Boolean(data.donate),
    'home-history': Boolean(data.history),
    'home-services': Boolean(data.services),
    'home-pictures': Boolean(data.heroSlides?.length),
    'home-gallery': shows('gallery') && hasRecords(data.gallery)
  };
  return data.order.filter((section) => shows(section) && isShown[section]);
}
