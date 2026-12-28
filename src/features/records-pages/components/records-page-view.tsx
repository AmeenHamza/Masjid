import { getTranslations } from 'next-intl/server';
import { ReportButton } from '@/features/records-pages/components/report-button';
import { FilterForm, PageLinks, Tabs } from '@/features/records-pages/components/record-controls';
import { RecordsTable } from '@/features/records-pages/components/records-table';
import { filterHref, type Filters, type RecordsPageKey } from '@/features/records-pages/filters';
import { loadRecordsPage } from '@/features/records-pages/server/load-page';
import { PublicFrame } from '@/features/public-site/components/public-frame';
import { UnavailableNotice } from '@/features/public-site/components/unavailable';
import { ShopBalanceSummary } from '@/features/shops/components/shop-balance-summary';
import type { Locale } from '@/i18n/config';

const ROWS_PER_PAGE = 50;

/** One public page of records: income, expense, shop, donations, Ramadan or fitrah. */
export async function RecordsPageView({ page, locale, filters = {} }: { page: RecordsPageKey; locale: Locale; filters?: Filters }) {
  const [data, t] = await Promise.all([loadRecordsPage(page, locale, filters), getTranslations({ locale, namespace: 'recordsPage' })]);
  if (!data) return <UnavailableRecordsPage page={page} locale={locale} />;

  const pageCount = Math.max(1, Math.ceil(data.rows.length / ROWS_PER_PAGE));
  const pageNumber = Math.min(pageCount, Math.max(1, Math.trunc(Number(filters.page)) || 1));
  const rows = data.rows.slice((pageNumber - 1) * ROWS_PER_PAGE, pageNumber * ROWS_PER_PAGE);

  return (
    <PublicFrame locale={locale}>
      <header className="mb-6">
        <h1 className="text-4xl font-black tracking-tight">{data.title}</h1>
        <p className="mt-2 max-w-3xl text-slate-600 dark:text-slate-400">{data.subtitle}</p>
      </header>
      {data.tabs ? <Tabs tabs={data.tabs} label={data.title} /> : null}
      {data.filters.length ? <FilterForm page={page} fields={data.filters} view={data.chosen.view} submitLabel={t('show')} /> : null}
      <dl className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {data.figures.map((figure) => (
          <div key={figure.label} className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 dark:border-white/10 dark:bg-white/5">
            <dt className="text-sm font-semibold text-slate-600 dark:text-slate-400">{figure.label}</dt>
            <dd className="mt-1 text-2xl font-black">{figure.value}</dd>
          </div>
        ))}
      </dl>
      {data.shopBalances ? <ShopBalanceSummary {...data.shopBalances} /> : null}
      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-black">{t('records')}</h2>
          {data.report ? (
            <ReportButton
              href={filterHref(page, data.chosen).replace(/^\//, '/api/public/report/')}
              disabled={!data.rows.length}
              texts={{ download: t('download'), preparing: t('preparing'), failed: t('downloadFailed') }}
            />
          ) : null}
        </div>
        <RecordsTable columns={data.columns} rows={rows} total={data.total} emptyLabel={t('empty')} caption={data.title} />
        {pageCount > 1 ? (
          <PageLinks
            label={t('pages')}
            position={t('position', { page: pageNumber, count: pageCount })}
            previous={pageNumber > 1 ? { label: t('previous'), href: filterHref(page, { ...data.chosen, page: pageNumber - 1 }) } : undefined}
            next={pageNumber < pageCount ? { label: t('next'), href: filterHref(page, { ...data.chosen, page: pageNumber + 1 }) } : undefined}
          />
        ) : null}
      </section>
    </PublicFrame>
  );
}

async function UnavailableRecordsPage({ page, locale }: { page: RecordsPageKey; locale: Locale }) {
  const t = await getTranslations({ locale, namespace: 'pages' });
  return (
    <PublicFrame locale={locale}>
      <h1 className="mb-6 text-4xl font-black tracking-tight">{t(`${page}.title`)}</h1>
      <UnavailableNotice locale={locale} />
    </PublicFrame>
  );
}
