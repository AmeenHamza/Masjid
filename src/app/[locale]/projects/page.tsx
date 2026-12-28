export const dynamic = 'force-dynamic';

import { getProjects, getSiteSettings } from '@/features/public-site/server/public-data';
import { SiteHeader } from '@/features/public-site/components/site-header';
import { SiteFooter } from '@/features/public-site/components/site-footer';
import { ProjectCards } from '@/features/content/components/project-cards';
import { loadPublicPage } from '@/features/visibility/server/visibility';
import { UnavailablePage } from '@/features/public-site/components/unavailable';
import { getTranslations } from 'next-intl/server';
import { AutoRefresh } from '@/features/public-site/components/auto-refresh';

export default async function ProjectsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const resolvedLocale = locale as 'en' | 'ur';
  const [settings, projects, t] = await Promise.all([getSiteSettings(), loadPublicPage('projects', getProjects), getTranslations({ locale: resolvedLocale, namespace: 'pages' })]);
  if (!projects) return <UnavailablePage locale={resolvedLocale} title={t('projects.title')} settings={settings} />;

  return (
    <main>
      <AutoRefresh />
      <SiteHeader phone={settings.phone} masjidName={settings.masjidName} />
      <section className="mx-auto max-w-7xl px-4 py-10 lg:px-6">
        <h1 className="text-4xl font-black">{t('projects.title')}</h1>
        <p className="mt-2 text-slate-600 dark:text-slate-400">{t('projects.subtitle')}</p>
        <div className="mt-8">
          <ProjectCards projects={projects} locale={resolvedLocale} />
        </div>
      </section>
      <SiteFooter address={settings.address} phone={settings.phone} email={settings.email} />
    </main>
  );
}
