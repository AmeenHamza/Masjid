import type { ReactNode } from 'react';
import { HeroPictures } from '@/features/content/components/hero-pictures';
import { Courtyard } from '@/features/courtyard/components/courtyard';
import { HomeAccounts } from '@/features/home/components/home-accounts';
import { HomeDonate } from '@/features/home/components/home-donate';
import { HomeGallery } from '@/features/home/components/home-gallery';
import { HomeHistory } from '@/features/home/components/home-history';
import { HomeMadrasa } from '@/features/home/components/home-madrasa';
import { HomeProjects } from '@/features/home/components/home-projects';
import { HomeServices } from '@/features/home/components/home-services';
import { HomeToday } from '@/features/home/components/home-today';
import { HomeVisit, VISIT_ID } from '@/features/home/components/home-visit';
import { Motion } from '@/features/home/components/motion';
import { planSections, type Band } from '@/features/home/plan-sections';
import { getHomeData, listShownSections } from '@/features/home/server/home-data';
import { PublicFrame } from '@/features/public-site/components/public-frame';
import { getSiteIdentity } from '@/features/public-site/server/site-identity';
import { getDueTimes } from '@/features/staff/prayer-due';
import { StaffAttendanceSection } from '@/features/staff/components/staff-attendance-section';
import type { MovableSection } from '@/features/visibility/public-parts';
import type { Locale } from '@/i18n/config';
import { getTodayKey } from '@/lib/calculations';

/** The hero opens the page and the visit section closes it. What stands between them, and in which order, a super admin decides. */
export async function HomePage({ locale }: { locale: Locale }) {
  const [data, site] = await Promise.all([getHomeData(locale), getSiteIdentity(locale)]);
  const { shows, prayers, madrasa, history, services, donate } = data;
  const showsTimes = shows('home-prayer-times');
  const showsVisit = data.isKnown && shows('home-visit');

  const sections: Record<MovableSection, (band: Band) => ReactNode> = {
    'home-today': (band) => <HomeToday band={band} locale={locale} hijri={data.hijri} sunrise={data.sun.sunriseTime} juma={showsTimes ? prayers.juma : ''} maghrib={showsTimes ? prayers.maghrib : ''} announcement={data.announcement} />,
    'home-staff': (band) => <StaffAttendanceSection band={band} staff={data.staff} due={getDueTimes(prayers, getTodayKey())} locale={locale} />,
    'home-totals': (band) => <HomeAccounts band={band} data={data} locale={locale} />,
    'home-madrasa': (band) => madrasa && <HomeMadrasa band={band} content={madrasa} locale={locale} visitHref={showsVisit ? `#${VISIT_ID}` : undefined} />,
    'home-projects': (band) => <HomeProjects band={band} projects={data.projects} locale={locale} />,
    'home-donate': (band) => donate && <HomeDonate band={band} content={donate} locale={locale} />,
    'home-history': (band) => history && <HomeHistory band={band} content={history} locale={locale} />,
    'home-services': (band) => services && <HomeServices band={band} content={services} locale={locale} />,
    'home-pictures': (band) => <HeroPictures band={band} slides={data.heroSlides ?? []} locale={locale} />,
    'home-gallery': (band) => <HomeGallery band={band} items={data.gallery} locale={locale} />
  };

  return (
    <PublicFrame locale={locale} isAfterVisit={showsVisit}>
      <Courtyard locale={locale} name={site.name} address={site.address} prayers={showsTimes ? prayers : undefined} />
      {planSections(listShownSections(data)).map(({ section, band }) => <div key={section} data-section={section}>{sections[section](band)}</div>)}
      <Motion />
      {showsVisit ? <HomeVisit locale={locale} site={site} mapUrl={data.mapUrl} place={data.sun.place} /> : null}
    </PublicFrame>
  );
}
