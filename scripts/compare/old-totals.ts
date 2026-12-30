/**
 * What the first version of the site (commit b6d4736) showed for the same
 * records, copied from its src/lib/public-data.ts and its pages. Only used by
 * compare-totals.ts; never "correct" anything here.
 */
import type { Records, StoredRecord } from './open-copy';

type Period = { month: number; year: number };
type Rows = readonly StoredRecord[];

/** Its pages only ever loaded this many records of each kind. */
export const OLD_LIMIT = 200;

const amountOf = (rows: Rows, key: string) => rows.reduce((sum, row) => sum + Number(row[key] || 0), 0);
const isIn = (row: StoredRecord, { month, year }: Period) => Number(row.month) === month && Number(row.year) === year;
const before = ({ month, year }: Period): Period => (month === 1 ? { month: 12, year: year - 1 } : { month: month - 1, year });

const newestFirst = (...keys: string[]) => (a: StoredRecord, b: StoredRecord) => {
  for (const key of keys) {
    const [x, y] = [a[key], b[key]].map((value) => (value instanceof Date ? value.getTime() : (value as number | string | undefined) ?? ''));
    if (x !== y) return x < y ? 1 : -1;
  }
  return 0;
};

/** The records its pages worked with. */
export const oldPageRows = (rows: Rows, ...sort: string[]) => [...rows].sort(newestFirst(...(sort.length ? sort : ['createdAt']))).slice(0, OLD_LIMIT);
export const oldShopRows = (rows: Rows) => oldPageRows(rows, 'year', 'month', 'date', 'createdAt');

function sumNewestBalances(rows: Rows) {
  const newest = new Map<string, { rank: number; debt: number }>();
  for (const row of rows) {
    const key = `${String(row.shopName ?? '').trim()}|${String(row.ownerName ?? '').trim()}`;
    const rank = Number(row.year ?? 0) * 100 + Number(row.month ?? 0);
    const known = newest.get(key);
    if (!known || rank > known.rank) newest.set(key, { rank, debt: Number(row.debtAmount ?? 0) });
  }
  return [...newest.values()].reduce((sum, { debt }) => sum + debt, 0);
}

/** The Home page added up every record. */
export function oldHome(records: Records, now: Period) {
  const settled = before(now);
  const rent = amountOf(records.shops.filter((row) => isIn(row, settled)), 'paymentAmount');
  const donations = amountOf(records.donations.filter((row) => isIn(row, now)), 'amount');
  const upToSettled = records.shops.filter((row) => Number(row.year) < settled.year || (Number(row.year) === settled.year && Number(row.month) <= settled.month));
  return {
    income: donations + rent,
    rent,
    donations,
    expense: amountOf(records.expenses.filter((row) => isIn(row, now)), 'amount'),
    shopBalance: sumNewestBalances(upToSettled),
    fitrah: amountOf(records.fitrah.filter((row) => Number(row.year) === now.year), 'amount')
  };
}

/** The big figure of the Income page for a month: "Shop + Donations". */
export function oldIncomePage(records: Records, period: Period) {
  const rent = amountOf(oldShopRows(records.shops).filter((row) => isIn(row, before(period))), 'paymentAmount');
  return rent + amountOf(oldPageRows(records.donations).filter((row) => isIn(row, period)), 'amount');
}

/** The Shop page for a month with all shops. It only counted the shops with an entry in that month. */
export function oldShopPage(records: Records, period: Period) {
  const rows = oldShopRows(records.shops).filter((row) => isIn(row, period));
  return { received: amountOf(rows, 'paymentAmount'), balance: sumNewestBalances(rows), clear: rows.filter((row) => Number(row.debtAmount || 0) === 0).length };
}

export const oldYear = (rows: Rows, year: number) => amountOf(oldPageRows(rows).filter((row) => Number(row.year) === year), 'amount');
export const oldDonations = (rows: Rows, type: string) => amountOf(oldPageRows(rows).filter((row) => String(row.type || '').toLowerCase() === type), 'amount');

/** Every payment counted as a family of its own. */
export function oldFitrahPage(rows: Rows, type: string) {
  const shown = oldPageRows(rows).filter((row) => String(row.type || 'Fitrah').toLowerCase() === type);
  return { families: shown.length, members: amountOf(shown, 'membersCount'), amount: amountOf(shown, 'amount') };
}
