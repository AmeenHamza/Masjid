import 'server-only';
import { getTranslations } from 'next-intl/server';
import { getResourceConfig } from '@/features/admin/resource-config';
import { buildIncomeTotals } from '@/features/finance/income-totals';
import { getDonationRecords, getExpenseRecords, getIncomeRecords, getShopRecords } from '@/features/public-site/server/public-data';
import { filterHref, type Filters } from '@/features/records-pages/filters';
import { distinct, getPageTexts, isInFilter, matches, toFileName } from '@/features/records-pages/server/helpers';
import type { RecordsPage, RecordsReport } from '@/features/records-pages/types';
import { toReportColumns } from '@/features/reports/records-report';
import { loadPublicPage } from '@/features/visibility/server/visibility';
import type { Locale } from '@/i18n/config';
import { buildPeriodLabel, formatPeriod, getCurrentPeriod, getIncome, getRentMonthsOfYear, getShopRentPeriod, parseMonthParam, parseYearParam, sumAmounts, type Income } from '@/lib/calculations';

/** The PDF shows the same columns as the form in the admin panel. */
function buildReport(resource: string, title: string, rows: RecordsReport['rows'], month: number, year: number, totals = [{ label: 'Total Amount', value: sumAmounts(rows) }]): RecordsReport {
  const periodLabel = buildPeriodLabel(month, year);
  const columns = toReportColumns(getResourceConfig(resource)?.fields ?? []);
  return { title, periodLabel, columns, rows, totals, fileName: toFileName(title, periodLabel) };
}

export async function loadIncomePage(locale: Locale, filters: Filters): Promise<RecordsPage | null> {
  const [all, shops, donations, texts, names] = await Promise.all([
    loadPublicPage('income', getIncomeRecords), getShopRecords(), getDonationRecords(), getPageTexts(locale), getTranslations({ locale, namespace: 'income' })
  ]);
  if (!all || !shops || !donations) return null;
  const { t, common, money, count, text } = texts;

  // The current month and year, so the list matches the monthly figure above it.
  const current = getCurrentPeriod();
  const month = parseMonthParam(filters.month, current.month);
  const year = parseYearParam(filters.year, current.year);
  const records = all.filter((row) => matches(row, 'source', filters.source) && isInFilter(row, month, year));

  // The figures are for one month and its year, also when all months are listed.
  const period = { month: month || current.month, year: year || current.year };
  const sources = { donations, shopRecords: shops, otherIncome: all };
  const figure = (income: Income, when: string, rentWhen: string) => ({
    label: names('total', { period: when }),
    value: money(income.total),
    parts: [
      { label: names('donations', { period: when }), value: money(income.donations) },
      { label: names('rent', { period: rentWhen }), value: money(income.shopRent) },
      { label: names('other', { period: when }), value: money(income.other) }
    ]
  });
  const [from, to] = getRentMonthsOfYear(period.year).map((rentMonth) => formatPeriod(rentMonth, locale));

  return {
    title: t('income.title'),
    subtitle: t('income.subtitle'),
    chosen: { source: filters.source, month: String(month), year: String(year) },
    filters: [
      texts.choice('source', common('source'), t('allSources'), filters.source, distinct(all, 'source')),
      texts.months(month),
      texts.years(year, all.map((row) => Number(row.year) || current.year))
    ],
    figures: [
      figure(getIncome(period, sources), formatPeriod(period, locale), formatPeriod(getShopRentPeriod(period), locale)),
      figure(getIncome({ month: 0, year: period.year }, sources), names('year', { year: String(period.year) }), names('range', { from, to })),
      { label: names('entries'), value: count(records.length) }
    ],
    columns: [{ key: 'date', label: common('month') }, { key: 'title', label: common('title') }, { key: 'source', label: common('source') }, { key: 'amount', label: common('amount'), isAmount: true }],
    rows: records.map((row) => ({ date: texts.period(row), title: text(row.title), source: text(row.source), amount: money(row.amount) })),
    total: { label: common('listedTotal'), values: { amount: money(sumAmounts(records)) } },
    report: buildReport('income-records', 'Income Report', records, month, year, buildIncomeTotals(sumAmounts(records), { month, year }, getIncome({ month, year }, sources)))
  };
}

export async function loadExpensePage(locale: Locale, filters: Filters): Promise<RecordsPage | null> {
  const [all, texts] = await Promise.all([loadPublicPage('expense', getExpenseRecords), getPageTexts(locale)]);
  if (!all) return null;
  const { t, common, money, count, text } = texts;

  const current = getCurrentPeriod();
  const month = parseMonthParam(filters.month, current.month);
  const year = parseYearParam(filters.year, current.year);
  const records = all.filter((row) => matches(row, 'category', filters.category) && isInFilter(row, month, year));

  return {
    title: t('expense.title'),
    subtitle: t('expense.subtitle'),
    chosen: { category: filters.category, month: String(month), year: String(year) },
    filters: [
      texts.choice('category', common('category'), t('allCategories'), filters.category, distinct(all, 'category')),
      texts.months(month),
      texts.years(year, all.map((row) => Number(row.year) || current.year))
    ],
    // Always the current month and year, whatever is chosen in the filter.
    figures: [
      { label: formatPeriod(current, locale), value: money(sumAmounts(all.filter((row) => isInFilter(row, current.month, current.year)))) },
      { label: `${common('year')} ${current.year}`, value: money(sumAmounts(all.filter((row) => isInFilter(row, 0, current.year)))) },
      { label: common('entries'), value: count(records.length) }
    ],
    columns: [{ key: 'date', label: common('month') }, { key: 'title', label: common('title') }, { key: 'note', label: common('note') }, { key: 'amount', label: common('amount'), isAmount: true }],
    rows: records.map((row) => ({ date: texts.period(row), title: text(row.title), note: text(row.note), amount: money(row.amount) })),
    total: { label: common('listedTotal'), values: { amount: money(sumAmounts(records)) } },
    report: buildReport('expense-records', 'Expense Report', records, month, year)
  };
}

const DONATION_VIEWS = ['friday', 'box', 'masjid', 'madrasa'] as const;

export async function loadDonationsPage(locale: Locale, filters: Filters): Promise<RecordsPage | null> {
  const [all, texts] = await Promise.all([loadPublicPage('donations', getDonationRecords), getPageTexts(locale)]);
  if (!all) return null;
  const { t, common, money, count, text } = texts;

  const view = DONATION_VIEWS.find((key) => key === filters.view?.toLowerCase()) ?? 'friday';
  const month = parseMonthParam(filters.month, 0);
  const year = parseYearParam(filters.year, 0);
  const ofType = all.filter((row) => String(row.type || '').toLowerCase() === view);
  const records = ofType.filter((row) => isInFilter(row, month, year));
  const reportTitle = `${view[0].toUpperCase()}${view.slice(1)} Donation Report`;
  const periodLabel = buildPeriodLabel(month, year);

  return {
    title: t(`donationViews.${view}`),
    subtitle: t('donations.subtitle'),
    tabs: DONATION_VIEWS.map((key) => ({ label: t(`donationViews.${key}`), href: filterHref('donations', { view: key, month: month || undefined, year: year || undefined }), isActive: key === view })),
    chosen: { view, month: String(month), year: String(year) },
    filters: [texts.months(month), texts.years(year, ofType.map((row) => Number(row.year)))],
    figures: [{ label: common('entries'), value: count(records.length) }, { label: common('amount'), value: money(sumAmounts(records)) }],
    columns: [{ key: 'date', label: common('month') }, { key: 'donor', label: common('donor') }, { key: 'note', label: common('notes') }, { key: 'amount', label: common('amount'), isAmount: true }],
    rows: records.map((row) => ({ date: texts.period(row), donor: text(row.donorName), note: text(row.note), amount: money(row.amount) })),
    total: { label: common('listedTotal'), values: { amount: money(sumAmounts(records)) } },
    report: {
      title: reportTitle,
      periodLabel,
      columns: [
        { key: 'donorName', label: 'Donor Name' },
        { key: 'amount', label: 'Amount', type: 'amount' },
        { key: 'date', label: 'Date', type: 'date' },
        { key: 'month', label: 'Month' },
        { key: 'year', label: 'Year' },
        { key: 'note', label: 'Note' }
      ],
      rows: records,
      totals: [{ label: 'Total Amount', value: sumAmounts(records) }],
      fileName: toFileName(reportTitle, periodLabel)
    }
  };
}
