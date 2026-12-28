export const dynamic = 'force-dynamic';

import { getTranslations } from 'next-intl/server';
import { getGallery, getHeroSlides, getProjects, getSiteSettings, getSummaryMetrics, getTodayPrayerTimes } from '@/features/public-site/server/public-data';
import { Link } from '@/navigation';
import { formatPrayerTimeParts, type PrayerKey } from '@/features/prayer-times/prayer-activity';
import { SiteHeader } from '@/features/public-site/components/site-header';
import { SiteFooter } from '@/features/public-site/components/site-footer';
import { PrayerMarquee } from '@/features/prayer-times/components/prayer-marquee';
import { HeroSlider } from '@/features/content/components/hero-slider';
import { PrayerBox } from '@/features/prayer-times/components/prayer-box';
import { StaffAttendanceSection } from '@/features/staff/components/staff-attendance-section';
import { NavGrid } from '@/features/public-site/components/nav-grid';
import { SummaryMetrics } from '@/features/public-site/components/summary-metrics';
import { ProjectCards } from '@/features/content/components/project-cards';
import { MasonryGallery } from '@/features/content/components/masonry-gallery';
import { AutoRefresh } from '@/features/public-site/components/auto-refresh';
import { getHiddenParts } from '@/features/visibility/server/visibility';
import type { PublicPart } from '@/features/visibility/public-parts';
import { UnavailableNotice } from '@/features/public-site/components/unavailable';
import { formatCurrency, formatPeriod, getCurrentPeriod, getShopRentPeriod, MASJID_TIME_ZONE } from '@/lib/calculations';

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const resolvedLocale: 'en' | 'ur' = locale === 'ur' ? 'ur' : 'en';

  const hiddenParts = await getHiddenParts();
  const hidden: readonly PublicPart[] = hiddenParts ?? [];
  const shows = (...parts: PublicPart[]) => !parts.some((part) => hidden.includes(part));
  // Until it is known what is hidden, nothing that could be is read.
  const load = <T,>(shown: boolean, loader: () => Promise<T | null>) => (hiddenParts && shown ? loader() : null);

  const [settings, prayers, metrics, projects, gallery, heroSlides, tCommon, tNav, tHome, tMetrics, tBalances, tUnavailable] = await Promise.all([
    getSiteSettings(),
    getTodayPrayerTimes(),
    load(true, getSummaryMetrics),
    load(shows('projects'), getProjects),
    load(shows('gallery'), getGallery),
    load(shows('home-pictures'), getHeroSlides),
    getTranslations({ locale: resolvedLocale, namespace: 'common' }),
    getTranslations({ locale: resolvedLocale, namespace: 'nav' }),
    getTranslations({ locale: resolvedLocale, namespace: 'home' }),
    getTranslations({ locale: resolvedLocale, namespace: 'metrics' }),
    getTranslations({ locale: resolvedLocale, namespace: 'shopBalances' }),
    getTranslations({ locale: resolvedLocale, namespace: 'unavailable' })
  ]);

  const prayerLabels = resolvedLocale === 'ur'
    ? {
      fajr: 'فجر',
      zohar: 'ظہر',
      asr: 'عصر',
      maghrib: 'مغرب',
      isha: 'عشاء',
      juma: 'جمعہ'
    }
    : {
      fajr: 'Fajr',
      zohar: 'Zohar',
      asr: 'Asr',
      maghrib: 'Maghrib',
      isha: 'Isha',
      juma: 'Juma'
    };

  const getPrayerTime = (key: PrayerKey) => formatPrayerTimeParts(prayers[key]);

  const prayerItems = [
    { key: 'fajr', label: prayerLabels.fajr, time: getPrayerTime('fajr').time, period: getPrayerTime('fajr').period },
    { key: 'zohar', label: prayerLabels.zohar, time: getPrayerTime('zohar').time, period: getPrayerTime('zohar').period },
    { key: 'asr', label: prayerLabels.asr, time: getPrayerTime('asr').time, period: getPrayerTime('asr').period },
    { key: 'maghrib', label: prayerLabels.maghrib, time: getPrayerTime('maghrib').time, period: getPrayerTime('maghrib').period },
    { key: 'isha', label: prayerLabels.isha, time: getPrayerTime('isha').time, period: getPrayerTime('isha').period },
    { key: 'juma', label: prayerLabels.juma, time: getPrayerTime('juma').time, period: getPrayerTime('juma').period }
  ];

  const labels = {
    income: tNav('income'),
    expense: tNav('expense'),
    shop: tNav('shop'),
    shopBalance: tNav('shopBalance'),
    donation: tNav('donation'),
    fitrah: tNav('fitrah'),
    project: tNav('project'),
    gallery: tNav('gallery')
  };

  const showCount = (value: number | undefined) => (value === undefined ? tUnavailable('short') : String(value));
  const counts = {
    income: showCount(metrics?.totalIncome),
    expense: showCount(metrics?.yearlyExpense),
    // Rent actually received, not the number of entries.
    shop: showCount(metrics?.totalShopRentReceived),
    shopBalance: showCount(metrics?.totalShopBalance),
    donation: showCount(metrics?.totalDonation),
    fitrah: showCount(metrics?.totalFitrah),
    project: showCount(projects?.length),
    gallery: showCount(gallery?.length)
  };

  // The nav cards above show the current month's figures for everything
  // except shop (kept one month behind, since a month's rent is only ever
  // collected the following month). Deep-link each card into the same
  // period so what you land on matches the number you just clicked -
  // switching to "All Months" from there is still one click away.
  const current = getCurrentPeriod();
  const settled = getShopRentPeriod(current);
  const navHrefs = {
    income: `/income?month=${current.month}&year=${current.year}`,
    expense: `/expense?month=${current.month}&year=${current.year}`,
    shop: `/shop?month=${settled.month}&year=${settled.year}`,
    shopBalance: `/shop?month=${settled.month}&year=${settled.year}`,
    donation: `/donations?month=${current.month}&year=${current.year}`
  };

  const shopPeriodLabel = formatPeriod(metrics?.shopPeriod ?? settled, resolvedLocale);
  const navNotes: Record<string, string[]> = metrics ? {
    shop: [tBalances('homeReceived', { period: shopPeriodLabel })],
    shopBalance: [
      tBalances('owedByAll', { period: shopPeriodLabel }),
      ...(metrics.vacatedShopBalance > 0 ? [tBalances('homeVacated', { amount: formatCurrency(metrics.vacatedShopBalance, 'PKR', resolvedLocale) })] : []),
      ...(metrics.shopsWithoutEntry > 0 ? [tBalances('homeWithoutEntry', { count: metrics.shopsWithoutEntry, period: shopPeriodLabel })] : [])
    ]
  } : {};

  // The slider shows the Hero Slides from the admin panel, or the gallery pictures while there are none.
  const gallerySlides = (gallery ?? [])
    .filter((item) => item.mediaType === 'image' && item.url)
    .map((item) => ({ title: item.title, subtitle: item.caption || settings.madrasaName, imageUrl: item.url }));
  const slides = heroSlides?.length ? heroSlides : gallerySlides;

  return (
    <main>
      <AutoRefresh />
      <SiteHeader phone={settings.phone} masjidName={settings.masjidName} />
     
      {shows('home-prayer-times') ? <PrayerMarquee text={settings.prayerMarquee || tHome('marquee')} locale={resolvedLocale} items={prayerItems} /> : null}
      {shows('home-pictures') || shows('home-prayer-times') ? (
        <section className={`mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:px-6 ${shows('home-pictures', 'home-prayer-times') ? 'lg:grid-cols-[1.7fr_0.95fr]' : ''}`}>
          {shows('home-pictures') ? <HeroSlider slides={slides} emptyLabel={heroSlides && (gallery || !shows('gallery')) ? tUnavailable('noImages') : tUnavailable('title')} /> : null}
          {shows('home-prayer-times') ? <PrayerBox prayers={prayers} timeZone={MASJID_TIME_ZONE} /> : null}
        </section>
      ) : null}

      {hiddenParts && shows('home-staff') ? <StaffAttendanceSection locale={resolvedLocale} /> : null}

      {shows('home-totals') ? <section className="mx-auto max-w-7xl px-4 py-4 lg:px-6">
        {metrics ? (
          <SummaryMetrics
            locale={resolvedLocale}
            metrics={metrics}
            hidden={hidden}
            labels={{
              totalIncome: tMetrics('totalIncome'),
              monthlyShopIncome: `${tMetrics('monthlyShopIncome')} (${shopPeriodLabel})`,
              activeProjects: tMetrics('activeProjects'),
              yearlyExpense: tMetrics('yearlyExpense')
            }}
          />
        ) : <UnavailableNotice locale={resolvedLocale} />}
      </section> : null}

      <section className="mx-auto max-w-7xl px-4 py-8 lg:px-6">
        <div className="mb-5 flex items-end justify-between gap-4">
          <div>
            <p className="text-sm uppercase tracking-[0.3em] text-emerald-700">{tHome('navigation')}</p>
            <h2 className="mt-2 text-3xl font-black">{settings.masjidName}</h2>
          </div>
        </div>
        <NavGrid labels={labels} counts={counts} showMoreLabel={tCommon('showMore')} hrefs={navHrefs} notes={navNotes} hidden={hidden} />
      </section>

    {shows('projects', 'home-projects') ? <section className="mx-auto max-w-7xl px-4 py-8 lg:px-6">
  <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
    <div>
      <p className="text-sm uppercase tracking-[0.3em] text-emerald-700">{tHome('projectsHeading')}</p>
      <h2 className="mt-2 text-3xl font-black">{tHome('activeProjectsHeading')}</h2>
    </div>
    <Link href="/projects" className="inline-flex items-center justify-center rounded-full border border-emerald-200 bg-white px-4 py-2 text-sm font-bold text-emerald-700 transition hover:bg-emerald-50 dark:border-emerald-500/30 dark:bg-slate-950 dark:text-emerald-300 dark:hover:bg-slate-900">
      {tHome('viewAll')}
    </Link>
  </div>
  {projects ? <ProjectCards projects={projects.slice(0, 3)} locale={resolvedLocale} /> : <UnavailableNotice locale={resolvedLocale} />}
</section> : null}

      {shows('gallery', 'home-gallery') ? <section className="mx-auto max-w-7xl px-4 py-8 lg:px-6">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.3em] text-emerald-700">{tHome('galleryHeading')}</p>
            <h2 className="mt-2 text-3xl font-black">{tHome('recentMedia')}</h2>
          </div>
          <Link href="/gallery" className="inline-flex items-center justify-center rounded-full border border-emerald-200 bg-white px-4 py-2 text-sm font-bold text-emerald-700 transition hover:bg-emerald-50 dark:border-emerald-500/30 dark:bg-slate-950 dark:text-emerald-300 dark:hover:bg-slate-900">
            {tHome('viewAll')}
          </Link>
        </div>
        {gallery ? <MasonryGallery items={gallery.slice(0, 3)} emptyLabel={tUnavailable('noImages')} /> : <UnavailableNotice locale={resolvedLocale} />}
      </section> : null}

      <SiteFooter address={settings.address} phone={settings.phone} email={settings.email} masjidName={settings.masjidName} />
    </main>
  );
}
