import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { HeroPictures } from '@/features/content/components/hero-pictures';
import { MasonryGallery } from '@/features/content/components/masonry-gallery';
import { ProjectCards } from '@/features/content/components/project-cards';
import { HomeFigures } from '@/features/home/components/home-figures';
import { getHomeData } from '@/features/home/server/home-data';
import { PrayerBox } from '@/features/prayer-times/components/prayer-box';
import { PublicFrame } from '@/features/public-site/components/public-frame';
import { UnavailableNotice } from '@/features/public-site/components/unavailable';
import { getSiteIdentity } from '@/features/public-site/server/site-identity';
import { StaffAttendanceSection } from '@/features/staff/components/staff-attendance-section';
import type { Locale } from '@/i18n/config';
import { getTodayKey } from '@/lib/calculations';

const PREVIEW_ITEMS = 3;

export async function HomePage({ locale }: { locale: Locale }) {
  const [data, site, t, common, prayers, unavailable] = await Promise.all([
    getHomeData(),
    getSiteIdentity(locale),
    getTranslations({ locale, namespace: 'home' }),
    getTranslations({ locale, namespace: 'common' }),
    getTranslations({ locale, namespace: 'prayers' }),
    getTranslations({ locale, namespace: 'unavailable' })
  ]);
  const { shows, projects, gallery, heroSlides } = data;

  // The Hero Slides from the admin panel, or the gallery pictures while there are none.
  const gallerySlides = (gallery ?? []).filter((item) => item.mediaType === 'image' && item.url).map((item) => ({ title: item.title, subtitle: item.caption, imageUrl: item.url }));
  const slides = heroSlides?.length ? heroSlides : gallerySlides;
  const isEmpty = heroSlides && (gallery || !shows('gallery'));

  return (
    <PublicFrame locale={locale} isWide>
      <h1 className="sr-only">{site.name}</h1>
      <div className={`mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:px-6 ${shows('home-pictures', 'home-prayer-times') ? 'lg:grid-cols-[1.7fr_1fr]' : ''}`}>
        {shows('home-prayer-times') ? (
          <div className="lg:order-last">
            <PrayerBox
              day={getTodayKey()}
              prayers={data.prayers}
              names={{ fajr: prayers('fajr'), zohar: prayers('zohar'), asr: prayers('asr'), maghrib: prayers('maghrib'), isha: prayers('isha'), juma: prayers('juma') }}
              texts={{ heading: common('prayerTimes'), missing: unavailable('short'), missingNote: unavailable('prayerTimes') }}
            />
          </div>
        ) : null}
        {shows('home-pictures') ? <HeroPictures slides={slides} emptyLabel={unavailable(isEmpty ? 'noImages' : 'title')} locale={locale} /> : null}
      </div>
      {data.isKnown && shows('home-staff') ? <StaffAttendanceSection locale={locale} /> : null}
      {shows('home-totals') ? <HomeFigures data={data} locale={locale} /> : null}
      {shows('projects', 'home-projects') ? (
        <PreviewSection title={t('projectsHeading')} href="/projects" more={t('viewAll')}>
          {projects ? <ProjectCards projects={projects.slice(0, PREVIEW_ITEMS)} locale={locale} /> : <UnavailableNotice locale={locale} />}
        </PreviewSection>
      ) : null}
      {shows('gallery', 'home-gallery') ? (
        <PreviewSection title={t('galleryHeading')} href="/gallery" more={t('viewAll')}>
          {gallery ? <MasonryGallery items={gallery.slice(0, PREVIEW_ITEMS)} emptyLabel={unavailable('noImages')} /> : <UnavailableNotice locale={locale} />}
        </PreviewSection>
      ) : null}
    </PublicFrame>
  );
}

function PreviewSection({ title, href, more, children }: { title: string; href: string; more: string; children: ReactNode }) {
  return (
    <section className="mx-auto max-w-7xl px-4 py-8 lg:px-6">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 className="text-2xl font-black">{title}</h2>
        <Link href={href} className="inline-flex min-h-11 items-center font-bold underline">{more}</Link>
      </div>
      {children}
    </section>
  );
}
