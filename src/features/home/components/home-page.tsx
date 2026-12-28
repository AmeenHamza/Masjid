import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';
import { HeroPictures } from '@/features/content/components/hero-pictures';
import { PictureGallery } from '@/features/content/components/picture-gallery';
import { ProjectCards } from '@/features/content/components/project-cards';
import { Courtyard } from '@/features/courtyard/components/courtyard';
import { HomeAccounts } from '@/features/home/components/home-accounts';
import { getHomeData } from '@/features/home/server/home-data';
import { PublicFrame } from '@/features/public-site/components/public-frame';
import { UnavailableNotice } from '@/features/public-site/components/unavailable';
import { getSiteIdentity } from '@/features/public-site/server/site-identity';
import { StaffAttendanceSection } from '@/features/staff/components/staff-attendance-section';
import type { Locale } from '@/i18n/config';

const PREVIEW_ITEMS = { projects: 2, gallery: 3 };

export async function HomePage({ locale }: { locale: Locale }) {
  const [data, site, t] = await Promise.all([getHomeData(), getSiteIdentity(locale), getTranslations({ locale, namespace: 'home' })]);
  const { shows, projects, gallery, heroSlides } = data;

  return (
    <PublicFrame locale={locale}>
      <Courtyard locale={locale} name={site.name} address={site.address} prayers={shows('home-prayer-times') ? data.prayers : undefined} />
      {shows('home-totals') ? <HomeAccounts data={data} locale={locale} /> : null}
      {shows('projects', 'home-projects') ? (
        <HomeSection title={t('projectsHeading')} href="/projects" more={t('allProjects')} isWall>
          {projects ? <ProjectCards titleTag="h3" projects={projects.slice(0, PREVIEW_ITEMS.projects)} locale={locale} /> : <UnavailableNotice locale={locale} />}
        </HomeSection>
      ) : null}
      {shows('home-pictures') && heroSlides?.length ? <HeroPictures slides={heroSlides} locale={locale} /> : null}
      {data.isKnown && shows('home-staff') ? <StaffAttendanceSection locale={locale} /> : null}
      {shows('gallery', 'home-gallery') ? (
        <HomeSection title={t('galleryHeading')} href="/gallery" more={t('allPictures')}>
          {gallery ? <PictureGallery items={gallery.slice(0, PREVIEW_ITEMS.gallery)} locale={locale} /> : <UnavailableNotice locale={locale} />}
        </HomeSection>
      ) : null}
    </PublicFrame>
  );
}

function HomeSection({ title, href, more, isWall, children }: { title: string; href: string; more: string; isWall?: boolean; children: ReactNode }) {
  return (
    <section className={`gutter py-16 md:py-[5.5rem] ${isWall ? 'bg-surface' : ''}`}>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-2">
        <h2 className="text-heading">{title}</h2>
        <Link href={href} className="inline-flex min-h-11 items-center font-medium text-brand underline underline-offset-4">{more}</Link>
      </div>
      {children}
    </section>
  );
}
