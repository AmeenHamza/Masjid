import type { ReportColumn, ReportTotal } from '@/features/reports/monthly-report-pdf';
import { formatPeriod, getClosingBalance, getShopBalances, getShopKey, sumBy, sumLatestBalances, type Period } from '@/lib/calculations';

type ShopRow = Record<string, unknown>;

/** Shared by the Shop page and the admin panel, so both PDFs always say the same. */
export const SHOP_REPORT_COLUMNS: ReportColumn[] = [
  { key: 'serialNumber', label: 'Receipt No.' },
  { key: 'shopName', label: 'Shop Name' },
  { key: 'ownerName', label: 'Rental Name' },
  { key: 'previousBalance', label: 'Previous Balance', type: 'amount' },
  { key: 'date', label: 'Payment Date', type: 'date' },
  { key: 'paymentAmount', label: 'Payment Received', type: 'amount' },
  { key: 'debtAmount', label: 'Shop Balance', type: 'amount' },
  { key: 'creditAmount', label: 'Credit', type: 'amount' },
  { key: 'note', label: 'Note' }
];

/** The month a balance is counted up to. 0 means "all"; undefined means up to now. */
export function getBalancePeriod(month: number, year: number): Period | undefined {
  return year ? { month: month || 12, year } : undefined;
}

/** `listed` are the rows in the report; `chosen` is every month of the shops it is about. */
export function buildShopReportTotals({ listed, chosen, month, year, allShops }: { listed: ShopRow[]; chosen: ShopRow[]; month: number; year: number; allShops: boolean }): ReportTotal[] {
  const period = getBalancePeriod(month, year);
  const balances = getShopBalances(chosen, period);
  const totals = [
    { label: 'Total Received Amount', value: sumBy(listed, 'paymentAmount') },
    { label: 'Balance of the entries listed', value: sumLatestBalances(listed) },
    { label: `Owed by ${allShops ? 'all' : 'the chosen'} shops ${period ? `up to ${formatPeriod(period)}` : 'now'}`, value: balances.total }
  ];
  if (balances.vacated > 0) totals.push({ label: 'Of this, owed by vacated shops', value: balances.vacated });
  if (balances.credit > 0) totals.push({ label: 'Credit of shops that paid in advance', value: balances.credit });
  return totals;
}

export type ShopBalanceSummaryData = {
  /** Undefined when all years are chosen: then the balances are those of now. */
  period?: Period;
  /** Only a single chosen month can have shops without an entry. */
  isSingleMonth: boolean;
  total: number;
  vacated: number;
  /** Paid in advance, not taken off the total. */
  credit: number;
  withoutEntry: Array<{ key: string; name: string; month: number; year: number; /** Below zero is credit. */ balance: number }>;
};

export function summarizeShopBalances(records: ShopRow[], month: number, year: number): ShopBalanceSummaryData {
  const period = getBalancePeriod(month, year);
  const isSingleMonth = Boolean(month && year);
  const { total, vacated, credit, withoutEntry } = getShopBalances(records, period);
  return {
    period,
    isSingleMonth,
    total,
    vacated,
    credit,
    withoutEntry: isSingleMonth ? withoutEntry.map((record) => ({
      key: getShopKey(record),
      name: [record.shopName, record.ownerName].filter(Boolean).join(' — '),
      month: Number(record.month),
      year: Number(record.year),
      balance: getClosingBalance(record)
    })) : []
  };
}
