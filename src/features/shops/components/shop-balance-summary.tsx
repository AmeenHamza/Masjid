import { useLocale, useTranslations } from 'next-intl';
import { UrduWords } from '@/features/content/components/words';
import type { ShopBalanceSummaryData } from '@/features/shops/shop-report';
import type { Locale } from '@/i18n/config';
import { formatCurrency, formatPeriod } from '@/lib/calculations';

/** Says what the shops owe, what the figure counts, and which shops have no entry for the month. */
export function ShopBalanceSummary({ summary, allShops }: { summary: ShopBalanceSummaryData; allShops: boolean }) {
  const t = useTranslations('shopBalances');
  const locale = useLocale() as Locale;
  const { period, isSingleMonth, total, vacated, credit, withoutEntry } = summary;
  const money = (value: number) => formatCurrency(value, 'PKR', locale);
  const periodLabel = period ? formatPeriod(period, locale) : '';
  const owedLabel = period
    ? t(allShops ? 'owedByAll' : 'owedByChosen', { period: periodLabel })
    : t(allShops ? 'owedNow' : 'owedNowChosen');

  const figures = [
    { label: owedLabel, value: money(total), note: t('owedNote') },
    { label: t('vacated'), value: money(vacated), note: t('vacatedNote') },
    ...(credit > 0 ? [{ label: t('credit'), value: money(credit), note: t('creditNote') }] : []),
    ...(isSingleMonth ? [{ label: t('withoutEntry', { period: periodLabel }), value: String(withoutEntry.length), note: withoutEntry.length ? t('withoutEntryNote') : t('allEntered') }] : [])
  ];

  return (
    <section aria-label={t('heading')} className="mb-10">
      <h2 className="text-subheading text-ink">{t('heading')}</h2>
      <dl className="slabs mt-4 [--slab:15rem]">
        {figures.map((figure) => (
          <div key={figure.label} className="!bg-page px-5 py-4">
            <dt className="text-base">{figure.label}</dt>
            <dd className="mt-1 text-heading font-semibold tabular-nums">{figure.value}</dd>
            <dd className="mt-1 text-sm text-soft">{figure.note}</dd>
          </div>
        ))}
      </dl>
      {withoutEntry.length ? (
        <ul className="mt-4 divide-y divide-line">
          {withoutEntry.map((record) => (
            <li key={record.key} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2 text-sm text-soft">
              <span className="font-semibold"><UrduWords>{record.name}</UrduWords></span>
              <span>{t('lastEntry', { period: formatPeriod(record, locale) })}</span>
              <span className="font-semibold">{record.balance < 0 ? t('creditAmount', { amount: money(-record.balance) }) : money(record.balance)}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
