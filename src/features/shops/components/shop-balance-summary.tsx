import { useLocale, useTranslations } from 'next-intl';
import type { ShopBalanceSummaryData } from '@/features/shops/shop-report';
import type { Locale } from '@/i18n/config';
import { formatCurrency, formatPeriod } from '@/lib/calculations';

/** Says what the shops owe, what the figure counts, and which shops have no entry for the month. */
export function ShopBalanceSummary({ summary, allShops }: { summary: ShopBalanceSummaryData; allShops: boolean }) {
  const t = useTranslations('shopBalances');
  const locale = useLocale() as Locale;
  const { period, isSingleMonth, total, vacated, withoutEntry } = summary;
  const money = (value: number) => formatCurrency(value, 'PKR', locale);
  const periodLabel = period ? formatPeriod(period, locale) : '';
  const owedLabel = period
    ? t(allShops ? 'owedByAll' : 'owedByChosen', { period: periodLabel })
    : t(allShops ? 'owedNow' : 'owedNowChosen');

  const figures = [
    { label: owedLabel, value: money(total), note: t('owedNote') },
    { label: t('vacated'), value: money(vacated), note: t('vacatedNote') },
    ...(isSingleMonth ? [{ label: t('withoutEntry', { period: periodLabel }), value: String(withoutEntry.length), note: withoutEntry.length ? t('withoutEntryNote') : t('allEntered') }] : [])
  ];

  return (
    <section aria-label={t('heading')} className="mb-6 rounded-[1.5rem] border border-slate-200/80 bg-white/85 p-4 shadow-sm dark:border-white/10 dark:bg-slate-950/70 sm:p-6">
      <h2 className="text-lg font-black text-slate-900 dark:text-white">{t('heading')}</h2>
      <dl className="mt-4 grid gap-4 md:grid-cols-3">
        {figures.map((figure) => (
          <div key={figure.label} className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-white/5">
            <dt className="text-sm font-semibold text-slate-700 dark:text-slate-200">{figure.label}</dt>
            <dd className="mt-2 text-2xl font-black text-slate-900 dark:text-emerald-300">{figure.value}</dd>
            <dd className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-400">{figure.note}</dd>
          </div>
        ))}
      </dl>
      {withoutEntry.length ? (
        <ul className="mt-4 divide-y divide-slate-200 dark:divide-white/10">
          {withoutEntry.map((record) => (
            <li key={record.key} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2 text-sm text-slate-700 dark:text-slate-300">
              <span className="font-semibold">{record.name}</span>
              <span>{t('lastEntry', { period: formatPeriod(record, locale) })}</span>
              <span className="font-bold">{money(record.balance)}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
