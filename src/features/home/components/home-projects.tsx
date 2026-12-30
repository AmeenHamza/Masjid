import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { ProjectProgress, ProjectStatus } from '@/features/content/components/project-progress';
import { SampleNote } from '@/features/content/components/sample-note';
import { shortenText, writtenIn } from '@/features/content/written-words';
import { HomeBand } from '@/features/home/components/home-band';
import { HomeHeading } from '@/features/home/components/home-heading';
import type { Band, Tone } from '@/features/home/plan-sections';
import { Picture } from '@/features/public-site/components/picture';
import { UnavailableNotice } from '@/features/public-site/components/unavailable';
import type { PublicProject } from '@/features/public-site/server/public-data';
import type { Locale } from '@/i18n/config';

const MAX_OTHERS = 3;
const PANELS: Record<Tone, string> = { marble: 'bg-page', wall: 'bg-surface', deep: 'bg-deep' };

/** The running project large, with its text cut into the picture, and the others small beside it. */
export async function HomeProjects({ band, projects, locale }: { band: Band; projects: PublicProject[] | null; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'home' });
  // The newest one that still needs money.
  const featured = projects?.find((project) => project.status === 'Incomplete') ?? projects?.[0];
  const others = (projects ?? []).filter((project) => project !== featured).slice(0, MAX_OTHERS);
  const description = shortenText(featured?.description);

  return (
    <HomeBand band={band}>
      <HomeHeading title={t('projectsHeading')} href="/projects" more={t('allProjects')} />
      {!featured ? <UnavailableNotice locale={locale} /> : (
        <div className={`grid gap-x-14 gap-y-14 ${others.length ? 'lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]' : ''}`}>
          <article>
            {featured.imageUrl ? <div className="relative aspect-[4/3] bg-sunken sm:aspect-[16/9]"><Picture src={featured.imageUrl} alt="" sizes="(min-width: 1024px) 60vw, 90vw" /></div> : null}
            <div className={`${PANELS[band.tone]} ${featured.imageUrl ? 'relative -mt-14 ms-auto w-[92%] ps-6 pt-6 sm:-mt-24 sm:w-[82%] sm:ps-10 sm:pt-8' : ''}`}>
              <ProjectStatus status={featured.status} locale={locale} />
              <h3 {...writtenIn(featured.title)} className="mt-3 text-heading">{featured.title}</h3>
              <p {...writtenIn(description.text)} className="mt-3 max-w-prose">{description.text}</p>
              <p className="mb-5 mt-1 max-w-prose">{description.isShortened ? <Link href={`/projects#project-${featured._id}`} className="inline-flex min-h-11 items-center font-medium text-brand underline underline-offset-4">{t('fullText')}</Link> : null}</p>
              <ProjectProgress project={featured} locale={locale} />
            </div>
          </article>
          {others.length ? (
            <div className="lg:pt-16">
              <h3 className="text-subheading">{t('otherProjects')}</h3>
              <ul className="mt-6 space-y-9">
                {others.map((project) => (
                  <li key={project._id} className="flex gap-5">
                    {project.imageUrl ? <div className="foil-arch relative h-28 w-[5.25rem] shrink-0 bg-sunken"><Picture src={project.imageUrl} alt="" sizes="84px" /></div> : null}
                    <div className="flex min-w-0 flex-1 flex-col">
                      <h4 {...writtenIn(project.title)} className="mb-3 font-medium">{project.title}</h4>
                      <ProjectProgress project={project} locale={locale} isShort />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      )}
      <SampleNote pictures={[featured, ...others].map((project) => project?.imageUrl)} locale={locale} />
    </HomeBand>
  );
}
