import { getTranslations } from 'next-intl/server';
import { EmptyState } from '@/components/ui/feedback';
import { SampleNote } from '@/features/content/components/sample-note';
import { writtenIn } from '@/features/content/written-words';
import { Picture } from '@/features/public-site/components/picture';
import type { PublicProject } from '@/features/public-site/server/public-data';
import type { Locale } from '@/i18n/config';
import { formatCurrency, getProjectProgress } from '@/lib/calculations';

const TONES: Record<string, string> = { Complete: 'text-brand', Incomplete: 'text-danger', Upcoming: 'text-info' };

export async function ProjectCards({ projects, locale, titleTag: Title }: { projects: PublicProject[]; locale: Locale; titleTag: 'h2' | 'h3' }) {
  const [t, common] = await Promise.all([getTranslations({ locale, namespace: 'projectCard' }), getTranslations({ locale, namespace: 'common' })]);
  if (!projects.length) return <EmptyState>{common('noRecordsYet')}</EmptyState>;

  return (
    <>
      <ul className="slabs [--slab:min(100%,26rem)]">
        {projects.map((project) => (
          <li key={project._id} className="flex flex-col !bg-page">
            {project.imageUrl ? <div className="relative h-56 md:h-72"><Picture src={project.imageUrl} alt="" sizes="(min-width: 900px) 50vw, 100vw" /></div> : null}
            <div className="flex flex-1 flex-col gap-4 p-6 md:p-8">
              <p className={`font-medium ${TONES[project.status] ?? ''}`}>{project.status in TONES ? t(project.status) : project.status}</p>
              <Title {...writtenIn(project.title)} className="text-subheading font-semibold">{project.title}</Title>
              <p {...writtenIn(project.description)} className="max-w-prose whitespace-pre-line">{project.description}</p>
              <ProjectMoney project={project} locale={locale} />
            </div>
          </li>
        ))}
      </ul>
      <SampleNote pictures={projects.map((project) => project.imageUrl)} locale={locale} />
    </>
  );
}

async function ProjectMoney({ project, locale }: { project: PublicProject; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'projectCard' });
  const { collected, target, remaining, percent } = getProjectProgress(project);
  const money = (value: number) => formatCurrency(value, 'PKR', locale);
  const done = Math.min(100, percent ?? 0);

  return (
    <div className="mt-auto">
      {percent === null ? <div className="h-[3px] bg-line-strong" /> : (
        <div role="progressbar" aria-label={project.title} aria-valuemin={0} aria-valuemax={100} aria-valuenow={done} className="h-3 border-b-[3px] border-line-strong bg-sunken">
          <div className="h-full bg-brand" style={{ width: `${done}%` }} />
        </div>
      )}
      <dl className="flex flex-wrap justify-between gap-x-8 pt-3.5">
        <div className="flex gap-2"><dt>{t('collected')}</dt><dd className="font-semibold tabular-nums">{money(collected)}</dd></div>
        {percent !== null ? <div className="flex gap-2"><dt>{t('target')}</dt><dd className="font-semibold tabular-nums">{money(target)}</dd></div> : null}
      </dl>
      {percent !== null ? (
        <p className="flex flex-wrap justify-between gap-x-8 text-sm text-soft">
          <span>{t('percent', { percent })}</span>
          <span>{remaining > 0 ? `${t('remaining')}: ${money(remaining)}` : t('targetReached')}</span>
        </p>
      ) : null}
    </div>
  );
}
