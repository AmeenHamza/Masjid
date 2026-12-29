import 'server-only';
import { getFitrahRecords, getRamadanDonationRecords, getRamadanExpenseRecords } from '@/features/public-site/server/public-data';
import { getIftarToday } from '@/features/ramadan/server/iftar';
import { filterHref, type Filters } from '@/features/records-pages/filters';
import { getPageTexts, type StoredRow } from '@/features/records-pages/server/helpers';
import type { RecordsPage } from '@/features/records-pages/types';
import { loadPublicPage } from '@/features/visibility/server/visibility';
import type { Locale } from '@/i18n/config';
import { countFamilies, getCurrentPeriod, parseYearParam, sumAmounts } from '@/lib/calculations';

type Texts = Awaited<ReturnType<typeof getPageTexts>>;

/** The same table for fitrah on its own page and on the Ramadan page. */
function buildFitrahTable(records: StoredRow[], { common, money, count, text }: Texts): Pick<RecordsPage, 'figures' | 'columns' | 'rows' | 'total'> {
  const { families, members } = countFamilies(records);
  return {
    figures: [
      { label: common('families'), value: count(families) },
      { label: common('members'), value: count(members) },
      { label: common('amount'), value: money(sumAmounts(records)) }
    ],
    columns: [{ key: 'year', label: common('year') }, { key: 'family', label: common('family') }, { key: 'members', label: common('members') }, { key: 'amount', label: common('amount'), isAmount: true }],
    rows: records.map((row) => ({ year: text(row.year), family: text(row.familyName), members: count(Number(row.membersCount || 0)), amount: money(row.amount) })),
    total: { label: common('listedTotal'), values: { amount: money(sumAmounts(records)) } }
  };
}

function buildRamadanTable(records: StoredRow[], nameField: 'donorName' | 'title', nameLabel: string, { common, money, count, text }: Texts): Pick<RecordsPage, 'figures' | 'columns' | 'rows' | 'total'> {
  return {
    figures: [{ label: common('entries'), value: count(records.length) }, { label: common('amount'), value: money(sumAmounts(records)) }],
    columns: [{ key: 'year', label: common('year') }, { key: 'name', label: nameLabel }, { key: 'note', label: common('notes') }, { key: 'amount', label: common('amount'), isAmount: true }],
    rows: records.map((row) => ({ year: text(row.year), name: text(row[nameField]), note: text(row.note), amount: money(row.amount) })),
    total: { label: common('listedTotal'), values: { amount: money(sumAmounts(records)) } }
  };
}

const RAMADAN_VIEWS = ['donation', 'expense', 'fitrah'] as const;

export async function loadRamadanPage(locale: Locale, filters: Filters): Promise<RecordsPage | null> {
  const [donations, expenses, fitrah, texts, iftar] = await Promise.all([loadPublicPage('ramadan', getRamadanDonationRecords), getRamadanExpenseRecords(), getFitrahRecords(), getPageTexts(locale), getIftarToday(locale)]);
  if (!donations || !expenses || !fitrah) return null;
  const { t, common, nav } = texts;

  const view = RAMADAN_VIEWS.find((key) => key === filters.view?.toLowerCase()) ?? 'donation';
  const currentYear = getCurrentPeriod().year;
  const year = parseYearParam(filters.year, currentYear);
  const years = [currentYear, ...[...donations, ...expenses, ...fitrah].map((row) => Number(row.year))];
  const ofYear = (rows: StoredRow[]) => rows.filter((row) => !year || Number(row.year) === year);

  const labels = { donation: nav('ramadanDonation'), expense: nav('ramadanExpense'), fitrah: common('fitrah') };
  const table = {
    donation: () => buildRamadanTable(ofYear(donations), 'donorName', common('donor'), texts),
    expense: () => buildRamadanTable(ofYear(expenses), 'title', common('title'), texts),
    fitrah: () => buildFitrahTable(ofYear(fitrah), texts)
  }[view]();

  return {
    title: labels[view],
    subtitle: t(view === 'donation' ? 'ramadanDonation.subtitle' : view === 'expense' ? 'ramadanExpense.subtitle' : 'fitrah.subtitle'),
    tabs: RAMADAN_VIEWS.map((key) => ({ label: labels[key], href: filterHref('ramadan', { view: key, year: year === currentYear ? undefined : year }), isActive: key === view })),
    chosen: { view, year: String(year) },
    filters: [texts.years(year, years)],
    ...table,
    figures: [...(iftar ? [{ label: t('ramadan.iftar'), value: iftar }] : []), ...table.figures]
  };
}

export async function loadFitrahPage(locale: Locale, filters: Filters): Promise<RecordsPage | null> {
  const [all, texts] = await Promise.all([loadPublicPage('fitrah', getFitrahRecords), getPageTexts(locale)]);
  if (!all) return null;
  const { t } = texts;
  const view = filters.view?.toLowerCase() === 'zakat' ? 'zakat' : 'fitrah';

  return {
    title: t(`${view}.title`),
    subtitle: t(`${view}.subtitle`),
    tabs: (['fitrah', 'zakat'] as const).map((key) => ({ label: t(`${key}.title`), href: filterHref('fitrah', { view: key === 'fitrah' ? undefined : key }), isActive: key === view })),
    chosen: { view },
    filters: [],
    ...buildFitrahTable(all.filter((row) => String(row.type || 'Fitrah').toLowerCase() === view), texts)
  };
}
