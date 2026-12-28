import { getTranslations } from 'next-intl/server';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import Image from 'next/image';
import type { PublicProject } from '@/features/public-site/server/public-data';
import { formatCurrency, getProjectProgress } from '@/lib/calculations';

const badgeClass: Record<string, string> = {
  Complete: 'bg-emerald-600 text-white',
  Incomplete: 'bg-amber-500 text-slate-950',
  Upcoming: 'bg-slate-700 text-white'
};

export async function ProjectCards({ projects, locale }: { projects: PublicProject[]; locale: 'en' | 'ur' }) {
  const t = await getTranslations({ locale, namespace: 'projectCard' });
  const common = await getTranslations({ locale, namespace: 'common' });
  if (!projects.length) return <p className="py-6 text-slate-600 dark:text-slate-400">{common('noRecordsYet')}</p>;
  const money = (value: number) => formatCurrency(value, 'PKR', locale);

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {projects.map((project) => {
        const { collected, target, remaining, percent } = getProjectProgress(project);
        return (
          <Card key={project._id} className="group overflow-hidden p-0 transition duration-300 hover:-translate-y-1 hover:shadow-xl">
            {project.imageUrl ? (
              <div className="relative h-48 overflow-hidden rounded-none">
                <Image src={project.imageUrl} alt={project.title} fill sizes="(min-width: 1280px) 33vw, (min-width: 768px) 50vw, 100vw" className="object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent" />
              </div>
            ) : null}
            <div className="p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-xl font-black tracking-tight">{project.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-400">{project.description}</p>
                </div>
                <Badge className={`shrink-0 ${badgeClass[project.status] || 'bg-slate-500 text-white'}`}>{project.status in badgeClass ? t(project.status) : project.status}</Badge>
              </div>

              <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="text-slate-600 dark:text-slate-400">{t('collected')}</dt>
                  <dd className="text-lg font-black">{money(collected)}</dd>
                </div>
                {percent !== null ? (
                  <div>
                    <dt className="text-slate-600 dark:text-slate-400">{t('target')}</dt>
                    <dd className="text-lg font-black">{money(target)}</dd>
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
                    className="mt-4 h-3 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10"
                  >
                    <div className="h-full rounded-full bg-gradient-to-r from-emerald-600 to-emerald-400" style={{ width: `${Math.min(100, percent)}%` }} />
                  </div>
                  <p className="mt-2 flex flex-wrap justify-between gap-2 text-sm text-slate-600 dark:text-slate-400">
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
