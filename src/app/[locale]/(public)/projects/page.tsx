import { getTranslations, setRequestLocale } from 'next-intl/server';
import { ProjectCards } from '@/features/content/components/project-cards';
import { PublicFrame } from '@/features/public-site/components/public-frame';
import { UnavailableNotice } from '@/features/public-site/components/unavailable';
import { buildPageMetadata } from '@/features/public-site/seo';
import { getProjects } from '@/features/public-site/server/public-data';
import { loadPublicPage } from '@/features/visibility/server/visibility';
import { readLocale } from '@/i18n/config';

export const dynamic = 'force-static';
export const revalidate = 300;

type Props = { params: Promise<{ locale: string }> };

export const generateMetadata = async ({ params }: Props) => buildPageMetadata('projects', readLocale((await params).locale));

export default async function ProjectsPage({ params }: Props) {
  const locale = readLocale((await params).locale);
  setRequestLocale(locale);
  const [projects, t] = await Promise.all([loadPublicPage('projects', getProjects), getTranslations({ locale, namespace: 'pages' })]);

  return (
    <PublicFrame locale={locale}>
      <h1 className="text-4xl font-black">{t('projects.title')}</h1>
      <p className="mb-8 mt-2 text-slate-600 dark:text-slate-400">{t('projects.subtitle')}</p>
      {projects ? <ProjectCards projects={projects} locale={locale} /> : <UnavailableNotice locale={locale} />}
    </PublicFrame>
  );
}
