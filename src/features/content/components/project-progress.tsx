import { getTranslations } from 'next-intl/server';
import type { PublicProject } from '@/features/public-site/server/public-data';
import type { Locale } from '@/i18n/config';
import { formatCurrency, getProjectProgress } from '@/lib/calculations';

type Props = { project: PublicProject; locale: Locale; /** Only the line and how far it is. */ isShort?: boolean };

/** What came in for a project, as a line that fills towards its target. */
export async function ProjectProgress({ project, locale, isShort = false }: Props) {
  const t = await getTranslations({ locale, namespace: 'projectCard' });
  const { collected, target, remaining, percent } = getProjectProgress(project);
  const money = (value: number) => formatCurrency(value, 'PKR', locale);
  const done = Math.min(100, percent ?? 0);

  return (
    <div className="mt-auto">
      {percent === null ? <div className="h-[3px] bg-line-strong" /> : (
        <div role="progressbar" aria-label={project.title} aria-valuemin={0} aria-valuemax={100} aria-valuenow={done} className={`draw-in border-b-[3px] border-line-strong bg-sunken ${isShort ? 'h-2' : 'h-3'}`}>
          <div className="h-full bg-brand" style={{ width: `${done}%` }} />
        </div>
      )}
      <div className={`flex flex-wrap justify-between gap-x-8 ${isShort ? 'pt-2 text-sm' : 'pt-3.5'}`}>
        <dl className="flex gap-2"><dt>{t('collected')}</dt><dd className="font-semibold tabular-nums">{money(collected)}</dd></dl>
        {percent !== null && !isShort ? <dl className="flex gap-2"><dt>{t('target')}</dt><dd className="font-semibold tabular-nums">{money(target)}</dd></dl> : null}
        {percent !== null && isShort ? <p className="text-soft">{t('percent', { percent })}</p> : null}
      </div>
      {percent !== null && !isShort ? (
        <p className="flex flex-wrap justify-between gap-x-8 text-sm text-soft">
          <span>{t('percent', { percent })}</span>
          <span>{remaining > 0 ? `${t('remaining')}: ${money(remaining)}` : t('targetReached')}</span>
        </p>
      ) : null}
    </div>
  );
}

const TONES: Record<string, string> = { Complete: 'text-brand', Incomplete: 'text-danger', Upcoming: 'text-info' };

export async function ProjectStatus({ status, locale }: { status: string; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'projectCard' });
  return <p className={`font-medium ${TONES[status] ?? ''}`}>{status in TONES ? t(status) : status}</p>;
}
