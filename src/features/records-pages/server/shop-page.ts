import 'server-only';
import { getShopRecords } from '@/features/public-site/server/public-data';
import type { Filters } from '@/features/records-pages/filters';
import { distinct, getPageTexts, isInFilter, matches, toFileName, type StoredRow } from '@/features/records-pages/server/helpers';
import type { RecordsPage, Tone } from '@/features/records-pages/types';
import { buildShopReportTotals, getBalancePeriod, SHOP_REPORT_COLUMNS, summarizeShopBalances } from '@/features/shops/shop-report';
import { loadPublicPage } from '@/features/visibility/server/visibility';
import type { Locale } from '@/i18n/config';
import { buildPeriodLabel, countClearShops, formatDate, formatPeriod, getBalanceLevel, getPeriodOf, getShopRentPeriod, parseMonthParam, parseYearParam, sumBy, sumLatestBalances } from '@/lib/calculations';

const BALANCE_TONES: Record<ReturnType<typeof getBalanceLevel>, Tone> = { green: 'good', amber: 'warning', red: 'bad' };

/** Every record has a month and year; the date is only for damaged old ones. */
function getRecordPeriod(record: StoredRow) {
  const fromDate = getPeriodOf(record.date || record.buyDate);
  const month = Number(record.month);
  const year = Number(record.year);
  return {
    month: Number.isInteger(month) && month >= 1 && month <= 12 ? month : fromDate?.month ?? 0,
    year: Number.isInteger(year) && year >= 1900 ? year : fromDate?.year ?? 0
  };
}

export async function loadShopPage(locale: Locale, filters: Filters): Promise<RecordsPage | null> {
  const [all, texts] = await Promise.all([loadPublicPage('shop', getShopRecords), getPageTexts(locale)]);
  if (!all) return null;
  const { t, common, balances, money, count, text } = texts;

  // Rent for a month is collected during the next one, so last month is the newest settled one.
  const settled = getShopRentPeriod();
  const month = parseMonthParam(filters.month, settled.month);
  const year = parseYearParam(filters.year, settled.year);
  const ofShop = all.filter((row) => matches(row, 'shopName', filters.shopName));
  const chosen = ofShop.filter((row) => matches(row, 'ownerName', filters.name));
  const records = chosen.filter((row) => isInFilter(getRecordPeriod(row), month, year));
  const allShops = !filters.shopName && !filters.name;
  const received = sumBy(records, 'paymentAmount');
  const periodLabel = `${filters.shopName || 'All Shops'} — ${buildPeriodLabel(month, year)}`;

  return {
    title: t('shop.title'),
    subtitle: t('shop.subtitle'),
    chosen: { shopName: filters.shopName, name: filters.name, month: String(month), year: String(year) },
    filters: [
      texts.choice('shopName', common('shop'), t('allShops'), filters.shopName, distinct(all, 'shopName')),
      texts.choice('name', common('ownerName'), t('allOwners'), filters.name, distinct(ofShop, 'ownerName')),
      texts.months(month),
      texts.years(year, ofShop.map((row) => getRecordPeriod(row).year))
    ],
    figures: [
      { label: `${common('paymentReceivedTotal')}${month && year ? ` (${formatPeriod({ month, year }, locale)})` : ''}`, value: money(received) },
      { label: common('entries'), value: count(records.length) },
      { label: common('clearShops'), value: count(countClearShops(chosen, getBalancePeriod(month, year))) }
    ],
    shopBalances: { summary: summarizeShopBalances(chosen, month, year), allShops },
    columns: [
      { key: 'shopName', label: common('shopName') },
      { key: 'ownerName', label: common('ownerName') },
      { key: 'receiptNo', label: common('receiptNo') },
      { key: 'period', label: common('month') },
      { key: 'date', label: common('date') },
      { key: 'status', label: common('status') },
      { key: 'paid', label: common('paymentReceived'), isAmount: true },
      { key: 'balance', label: common('shopBalance'), isAmount: true }
    ],
    rows: records.map((row) => ({
      shopName: text(row.shopName),
      ownerName: text(row.ownerName),
      receiptNo: text(row.serialNumber),
      period: texts.period(getRecordPeriod(row)),
      date: formatDate(row.date || row.buyDate, { locale: locale === 'ur' ? 'ur-PK' : 'en-PK' }),
      status: row.vacated ? { text: common('vacated'), tone: 'warning' } : common('active'),
      paid: money(row.paymentAmount),
      balance: { text: row.creditAmount ? balances('creditAmount', { amount: money(row.creditAmount) }) : money(row.debtAmount), tone: BALANCE_TONES[getBalanceLevel(row.debtAmount, row.monthlyRent)] }
    })),
    total: { label: balances('listedTotal'), values: { paid: money(received), balance: money(sumLatestBalances(records)) } },
    report: {
      title: 'Shop Rent Report',
      periodLabel,
      columns: SHOP_REPORT_COLUMNS,
      rows: records.map((row) => ({ ...row, date: row.date || row.buyDate })),
      totals: buildShopReportTotals({ listed: records, chosen, month, year, allShops }),
      fileName: toFileName('shop-rent-report', periodLabel)
    }
  };
}
