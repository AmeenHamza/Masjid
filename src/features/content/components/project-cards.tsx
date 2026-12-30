import { getTranslations } from 'next-intl/server';
import { EmptyState } from '@/components/ui/feedback';
import { ProjectProgress, ProjectStatus } from '@/features/content/components/project-progress';
import { SampleNote } from '@/features/content/components/sample-note';
import { writtenIn } from '@/features/content/written-words';
import { Picture } from '@/features/public-site/components/picture';
import type { PublicProject } from '@/features/public-site/server/public-data';
import type { Locale } from '@/i18n/config';

export async function ProjectCards({ projects, locale }: { projects: PublicProject[]; locale: Locale }) {
  const common = await getTranslations({ locale, namespace: 'common' });
  if (!projects.length) return <EmptyState>{common('noRecordsYet')}</EmptyState>;

  return (
    <>
      <ul className="slabs [--slab:min(100%,26rem)]">
        {projects.map((project) => (
          <li key={project._id} id={`project-${project._id}`} className="flex scroll-mt-4 flex-col !bg-page">
            {project.imageUrl ? <div className="relative h-56 md:h-72"><Picture src={project.imageUrl} alt="" sizes="(min-width: 900px) 50vw, 100vw" /></div> : null}
            <div className="flex flex-1 flex-col gap-4 p-6 md:p-8">
              <ProjectStatus status={project.status} locale={locale} />
              <h2 {...writtenIn(project.title)} className="text-subheading font-semibold">{project.title}</h2>
              <p {...writtenIn(project.description)} className="max-w-prose whitespace-pre-line">{project.description}</p>
              <ProjectProgress project={project} locale={locale} />
            </div>
          </li>
        ))}
      </ul>
      <SampleNote pictures={projects.map((project) => project.imageUrl)} locale={locale} />
    </>
  );
}
