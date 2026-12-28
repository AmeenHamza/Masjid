import { getTranslations } from 'next-intl/server';
import { Card } from '@/components/ui/card';
import { Badge, type Tone } from '@/components/ui/feedback';
import { Picture } from '@/features/public-site/components/picture';
import type { PublicProject } from '@/features/public-site/server/public-data';
import { formatCurrency, getProjectProgress } from '@/lib/calculations';

const TONES: Record<string, Tone> = { Complete: 'good', Incomplete: 'warn', Upcoming: 'info' };

export async function ProjectCards({ projects, locale }: { projects: PublicProject[]; locale: 'en' | 'ur' }) {
  const t = await getTranslations({ locale, namespace: 'projectCard' });
  const common = await getTranslations({ locale, namespace: 'common' });
  if (!projects.length) return <p className="py-6 text-soft 400">{common('noRecordsYet')}</p>;
  const money = (value: number) => formatCurrency(value, 'PKR', locale);

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {projects.map((project) => {
        const { collected, target, remaining, percent } = getProjectProgress(project);
        return (
          <Card key={project._id} className="overflow-hidden p-0 sm:p-0">
            {project.imageUrl ? (
              <div className="relative h-48">
                <Picture src={project.imageUrl} alt="" sizes="(min-width: 1280px) 33vw, (min-width: 768px) 50vw, 100vw" />
              </div>
            ) : null}
            <div className="p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-subheading">{project.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-soft 400">{project.description}</p>
                </div>
                <Badge tone={TONES[project.status]} className="shrink-0">{project.status in TONES ? t(project.status) : project.status}</Badge>
              </div>

              <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="text-soft 400">{t('collected')}</dt>
                  <dd className="text-subheading">{money(collected)}</dd>
                </div>
                {percent !== null ? (
                  <div>
                    <dt className="text-soft 400">{t('target')}</dt>
                    <dd className="text-subheading">{money(target)}</dd>
                  </div>
                ) : null}
              </dl>
              {percent !== null ? (
                <>
                  <div
                    role="progressbar"
                    aria-label={project.title}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.min(100, percent)}
                    className="mt-4 h-3 overflow-hidden rounded-full bg-sunken"
                  >
                    <div className="h-full rounded-full bg-brand" style={{ width: `${Math.min(100, percent)}%` }} />
                  </div>
                  <p className="mt-2 flex flex-wrap justify-between gap-2 text-sm text-soft 400">
                    <span>{t('percent', { percent })}</span>
                    <span>{remaining > 0 ? `${t('remaining')}: ${money(remaining)}` : t('targetReached')}</span>
                  </p>
                </>
              ) : null}
            </div>
          </Card>
        );
      })}
    </div>
  );
}
