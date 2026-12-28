export const dynamic = 'force-dynamic';

import { getShopRecords, getSiteSettings } from '@/features/public-site/server/public-data';
import { SiteHeader } from '@/features/public-site/components/site-header';
import { SiteFooter } from '@/features/public-site/components/site-footer';
import { SectionPage } from '@/features/public-site/components/section-page';
import { DownloadReportButton } from '@/features/reports/components/download-report-button';
import { loadPublicPage } from '@/features/visibility/server/visibility';
import { UnavailablePage } from '@/features/public-site/components/unavailable';
import { getTranslations } from 'next-intl/server';
import { ShopBalanceSummary } from '@/features/shops/components/shop-balance-summary';
import { buildShopReportTotals, SHOP_REPORT_COLUMNS, summarizeShopBalances } from '@/features/shops/shop-report';
import { formatCurrency, buildPeriodLabel, formatDate, getBalanceLevel, getCurrentPeriod, getMonthName, getPeriodOf, getShopRentPeriod, parseMonthParam, parseYearParam, sumBy, sumLatestBalances } from '@/lib/calculations';

function normalizeShopName(value: unknown, fallback: string | null) {
  if (Array.isArray(value)) {
    return String(value[0] ?? '') || fallback;
  }

  const normalized = String(value ?? '').trim();
  return normalized ? normalized : fallback;
}

// Every record has a month and year; the date is only for damaged old ones.
function getShopRecordPeriod(record: Record<string, unknown>) {
  const fromDate = getPeriodOf(record.date || record.buyDate);
  const month = Number(record.month);
  const year = Number(record.year);
  return {
    month: Number.isInteger(month) && month >= 1 && month <= 12 ? month : fromDate?.month ?? null,
    year: Number.isInteger(year) && year >= 1900 ? year : fromDate?.year ?? null
  };
}

export default async function ShopPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const { locale } = await params;
  const resolvedLocale = locale as 'en' | 'ur';
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  // Rent for a given month is only ever collected the following month (e.g.
  // July's rent comes in during August), so the current calendar month never
  // has any payments recorded against it yet. Default the view to last
  // month instead, which is the most recent period that's actually settled.
  const { month: defaultMonth, year: defaultYear } = getShopRentPeriod();
  const selectedShopName = normalizeShopName(resolvedSearchParams?.shopName, null);
  const selectedOwnerName = normalizeShopName(resolvedSearchParams?.name, null);
  const selectedMonth = parseMonthParam(resolvedSearchParams?.month, defaultMonth);
  const selectedYear = parseYearParam(resolvedSearchParams?.year, defaultYear);
  const [allRecords, settings, t, common] = await Promise.all([loadPublicPage('shop', getShopRecords), getSiteSettings(), getTranslations({ locale: resolvedLocale, namespace: 'pages' }), getTranslations({ locale: resolvedLocale, namespace: 'common' })]);
  if (!allRecords) return <UnavailablePage locale={resolvedLocale} title={t('shop.title')} settings={settings} />;
  const tBalances = await getTranslations({ locale: resolvedLocale, namespace: 'shopBalances' });
  const numberFormatter = new Intl.NumberFormat(resolvedLocale === 'ur' ? 'ur-PK' : 'en-PK');

  const shopNames = Array.from(new Set(allRecords.map((item: any) => String(item.shopName || '').trim()).filter(Boolean))).sort((a, b) => a.localeCompare(b));
  const ownerNames = Array.from(new Set(allRecords
    .filter((item: any) =>
      (!selectedShopName || String(item.shopName || '').trim() === selectedShopName)
    )
    .map((item: any) => String(item.ownerName || '').trim())
    .filter(Boolean))).sort((a, b) => a.localeCompare(b));
  const years = Array.from(new Set(allRecords
    .filter((item: any) =>
      (!selectedShopName || String(item.shopName || '').trim() === selectedShopName)
    )
    .map((item: any) => getShopRecordPeriod(item).year || getCurrentPeriod().year))).filter((year) => Number.isInteger(year)).sort((a, b) => b - a);
  if (selectedYear && !years.includes(selectedYear)) {
    years.push(selectedYear);
    years.sort((a, b) => b - a);
  }
  const chosenRecords = allRecords.filter((item: any) =>
    (!selectedShopName || String(item.shopName || '').trim() === selectedShopName) &&
    (!selectedOwnerName || String(item.ownerName || '').trim() === selectedOwnerName)
  );
  const isAllShops = !selectedShopName && !selectedOwnerName;
  const records = chosenRecords.filter((item: any) =>
    (!selectedMonth || getShopRecordPeriod(item).month === selectedMonth) &&
    (!selectedYear || getShopRecordPeriod(item).year === selectedYear)
  );

  // Any non-empty filtered result can generate a report - a specific Name
  // gives an individual tenant's report, a specific Shop (with Name left on
  // "All") covers that shop's whole history, and Month/Year alone with both
  // left on "All" gives a bulk report across every shop for that period.
  const shopReportReady = records.length > 0;
  // Header reflects the filter exactly: which shop(s) and which period,
  // e.g. "SHOP-01 — August 2026" or "SHOP-01 — All Records" or
  // "All Shops — All Records".
  const shopReportPeriodLabel = `${selectedShopName || 'All Shops'} — ${buildPeriodLabel(selectedMonth, selectedYear)}`;
  const shopReportTotalBalance = sumLatestBalances(records);

  const totalShops = records.length;
  const clearShops = records.filter((item: any) => Number(item.debtAmount || 0) === 0).length;
  const totalPaymentReceived = sumBy(records, 'paymentAmount');

  const rows = records.map((item: any) => ({
    [common('receiptNo')]: String(item.serialNumber || '-'),
    [common('date')]: formatDate(item.date || item.buyDate, { locale: resolvedLocale === 'ur' ? 'ur-PK' : 'en-PK' }),
    [common('month')]: String(getShopRecordPeriod(item).month || selectedMonth),
    [common('year')]: String(getShopRecordPeriod(item).year || selectedYear),
    [common('shopName')]: String(item.shopName || item.itemName || '-'),
    [common('ownerName')]: String(item.ownerName || '-'),
    [common('status')]: item.vacated ? common('vacated') : common('active'),
    [common('paymentReceived')]: formatCurrency(Number(item.paymentAmount || 0), 'PKR', resolvedLocale),
    [common('shopBalance')]: formatCurrency(Number(item.debtAmount || 0), 'PKR', resolvedLocale)
  }));

  const columns = [common('receiptNo'), common('date'), common('month'), common('year'), common('shopName'), common('ownerName'), common('status'), common('paymentReceived'), common('shopBalance')];

  // Balance color: red if more than one month's rent is owed, green if
  // fully clear, amber for anything owed in between.
  const balanceColors = records.map((item: any) => getBalanceLevel(item.debtAmount, item.monthlyRent));

  const normalizedRows = rows;

  return (
    <>
      <SiteHeader phone={settings.phone} masjidName={settings.masjidName} />
      <main className="mx-auto max-w-7xl px-4 pt-6 lg:px-6">
        <form className="mb-6 grid gap-3 rounded-[1.5rem] border border-slate-200/80 bg-white/85 p-4 shadow-sm backdrop-blur dark:border-white/10 dark:bg-slate-950/70 sm:grid-cols-2 sm:items-end lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
          <label className="min-w-0">
            <div className="mb-2 text-sm font-semibold text-slate-700 dark:text-slate-200">{common('shop')}</div>
            <select name="shopName" defaultValue={selectedShopName ?? ''} className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-900 outline-none transition focus:border-emerald-400 dark:border-white/10 dark:bg-white/5 dark:text-white">
              <option value="">{t('allShops')}</option>
              {shopNames.map((shopName) => (
                <option key={shopName} value={shopName}>{shopName}</option>
              ))}
            </select>
          </label>
          <label className="min-w-0">
            <div className="mb-2 text-sm font-semibold text-slate-700 dark:text-slate-200">{common('ownerName')}</div>
            <select name="name" defaultValue={selectedOwnerName ?? ''} className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-900 outline-none transition focus:border-emerald-400 dark:border-white/10 dark:bg-white/5 dark:text-white">
              <option value="">{t('allOwners')}</option>
              {ownerNames.map((ownerName) => (
                <option key={ownerName} value={ownerName}>{ownerName}</option>
              ))}
            </select>
          </label>
          <label className="min-w-0">
            <div className="mb-2 text-sm font-semibold text-slate-700 dark:text-slate-200">{common('month')}</div>
            <select name="month" defaultValue={String(selectedMonth)} className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-900 outline-none transition focus:border-emerald-400 dark:border-white/10 dark:bg-white/5 dark:text-white">
              <option value="0">{t('allMonths')}</option>
              {Array.from({ length: 12 }, (_, index) => index + 1).map((month) => (
                <option key={month} value={month}>{getMonthName(month)}</option>
              ))}
            </select>
          </label>
          <label className="min-w-0">
            <div className="mb-2 text-sm font-semibold text-slate-700 dark:text-slate-200">{common('year')}</div>
            <select name="year" defaultValue={String(selectedYear)} className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-900 outline-none transition focus:border-emerald-400 dark:border-white/10 dark:bg-white/5 dark:text-white">
              <option value="0">{t('allYears')}</option>
              {years.map((year) => (
                <option key={year} value={year}>{year}</option>
              ))}
            </select>
          </label>
          <button type="submit" className="rounded-2xl bg-emerald-700 px-5 py-3 text-sm font-bold text-white transition hover:bg-emerald-600">Filter</button>
        </form>
        <div className="mb-6 flex justify-end">
          <DownloadReportButton
            siteTitle={settings.masjidName}
            reportTitle="Shop Rent Report"
            periodLabel={shopReportPeriodLabel}
            columns={SHOP_REPORT_COLUMNS}
            rows={records.map((item: any) => ({ ...item, date: item.date || item.buyDate }))}
            totals={buildShopReportTotals({ listed: records, chosen: chosenRecords, month: selectedMonth, year: selectedYear, allShops: isAllShops })}
            paperSettings={settings}
            fileName={`shop-rent-report-${shopReportPeriodLabel.replace(/[^a-z0-9]+/gi, '-')}.pdf`.toLowerCase()}
            label={t('downloadReport')}
            disabledReason={shopReportReady ? null : 'No records match the current filter.'}
          />
        </div>
        <ShopBalanceSummary summary={summarizeShopBalances(chosenRecords, selectedMonth, selectedYear)} allShops={isAllShops} />
      </main>
      <SectionPage
        brandLabel={`${common('brandTop')} ${common('brandBottom')}`}
        title={t('shop.title')}
        subtitle={`${t('shop.subtitle')} ${buildPeriodLabel(selectedMonth, selectedYear)}`}
        summary={[
          { label: common('entries'), value: numberFormatter.format(totalShops) },
          { label: common('clearShops'), value: numberFormatter.format(clearShops) },
          { label: common('paymentReceivedTotal'), value: formatCurrency(totalPaymentReceived, 'PKR', resolvedLocale) }
        ]}
        columns={columns}
        rows={normalizedRows}
        recordsLabel={common('records')}
        noRecordsLabel={common('noRecordsYet')}
        columnColorOverrides={{ column: common('shopBalance'), colors: balanceColors }}
        totalRow={{
          label: tBalances('listedTotal'),
          valuesByColumn: {
            [common('paymentReceived')]: formatCurrency(totalPaymentReceived, 'PKR', resolvedLocale),
            [common('shopBalance')]: formatCurrency(shopReportTotalBalance, 'PKR', resolvedLocale)
          }
        }}
      />
      <SiteFooter address={settings.address} phone={settings.phone} email={settings.email} />
    </>
  );
}
